import { useEffect, useRef, useState } from 'react'
import { useReducedMotion } from './useReducedMotion'

// THE COLOUR BEHIND THE HOMEPAGE DEMO: a slow mesh of six colours, cut into rings that follow the demo's
// round corners. One small shader, drawn on tablets and computers only. It is decoration, so it gives way:
// no WebGL and the stylesheet's still glow stays; a slow graphics card, or reduced motion, and one still
// picture is drawn; off screen, in a hidden tab or with the demo paused nothing moves. It shows once the
// demo it frames has arrived (`ready`), so the rings are never seen around an empty space.

const FRAME_MS = 1000 / 24
const SLOW_MS = 14 // a frame dearer than this is not worth drawing again
const MAX_PIXELS = 1.35e6

const VERTEX = 'attribute vec2 a;void main(){gl_Position=vec4(a,0.,1.);}'
const FRAGMENT = `precision highp float;uniform vec2 S;uniform vec4 D;uniform float T,W,R,B;
vec3 lin(vec3 c){return pow(c,vec3(2.2));}
vec3 mesh(vec2 u){vec3 s=vec3(0.);float w=0.;
 vec2 c0=vec2(.10+.05*sin(T*.5),.56+.24*cos(T*.5)),c1=vec2(.32+.20*cos(T*.42),.92+.06*sin(T*.5)),c2=vec2(.68+.20*sin(T*.38),.88+.08*cos(T*.5)),c3=vec2(.93+.04*cos(T*.43),.54+.24*sin(T*.46)),c4=vec2(.82+.06*sin(T*.4),.30+.20*cos(T*.52)),c5=vec2(.15+.06*cos(T*.36),.30+.20*sin(T*.44));
 #define B(c,col,r) {float q=exp(-dot((u-c)*vec2(1.5,1.),(u-c)*vec2(1.5,1.))/(r*r));s+=q*lin(col);w+=q;}
 B(c0,vec3(.165,.376,.91),.30) B(c1,vec3(.46,.36,.93),.27) B(c2,vec3(.98,.44,.40),.28) B(c3,vec3(1.,.70,.32),.27) B(c4,vec3(.99,.55,.62),.24) B(c5,vec3(.36,.72,.93),.24)
 return s/max(w,1e-4);}
void main(){vec2 p=vec2(gl_FragCoord.x,(S.y+B)*R-gl_FragCoord.y)/R;
 float C=150.;vec2 q=vec2(abs(p.x-(D.x+D.z)*.5)-(D.z-D.x)*.5+C-24.,p.y-D.w+C-24.);float d=length(max(q,0.))+min(max(q.x,q.y),0.)-C;
 float f=d/mix(52.,74.,W),b=floor(f),e=fract(f);
 // A ring's last pixel and a half runs into the next ring, so its edge is smooth.
 float t=smoothstep(1.-1.5/(R*mix(52.,74.,W)),1.,e);b+=t;e*=1.-t;
 vec2 u=p/S;u+=vec2(.055,-.035)*(b-1.)*vec2(clamp((S.x*.5-p.x)/(S.x*.22),-1.,1.),1.);u+=(e-.5)*.05;
 float k=smoothstep(D.w-mix(120.,170.,W),S.y+B-8.,p.y);
 vec3 col=mesh(u);float lift=(1.-k)*mix(.16,-.05,smoothstep(0.,1.,e));col=mix(col,vec3(1.),max(lift,0.));col*=1.+min(lift,0.);col=pow(col,vec3(1./2.2));
 float side=smoothstep(mix(.20,.24,W),.43,abs(p.x/S.x-.5));
 float a=smoothstep(D.y-mix(-10.,mix(250.,320.,W),side),D.y+mix(mix(90.,180.,W),70.,side),p.y);a*=a*(3.-2.*a);
 a*=1.-smoothstep(170.,430.,d);float edge=mix(24.,120.,W);a*=smoothstep(0.,edge,p.x)*smoothstep(0.,edge,S.x-p.x);
 // It thins out from inside the demo's lower half and is gone at the canvas's foot, well under the opening, so it never ends on a line.
 a*=(1.-k)*(1.-k*.5);
 gl_FragColor=vec4(col*a,a);}`

function program(gl) {
  const p = gl.createProgram()
  for (const [kind, text] of [[gl.VERTEX_SHADER, VERTEX], [gl.FRAGMENT_SHADER, FRAGMENT]]) {
    const s = gl.createShader(kind)
    gl.shaderSource(s, text)
    gl.compileShader(s)
    gl.attachShader(p, s)
  }
  gl.linkProgram(p)
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) return null
  gl.useProgram(p)
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer())
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW)
  gl.enableVertexAttribArray(0)
  gl.vertexAttribPointer(gl.getAttribLocation(p, 'a'), 2, gl.FLOAT, false, 0, 0)
  return p
}

export default function HeroMesh({ frame, ready, paused }) {
  const canvas = useRef(null)
  const [drawn, setDrawn] = useState(false)
  const reduced = useReducedMotion()
  // Read by the drawing loop, so pausing never rebuilds the canvas.
  const rest = useRef(true)
  const rerun = useRef(null)

  useEffect(() => {
    const el = canvas.current
    if (!el || !frame) return undefined
    const gl = el.getContext('webgl', { antialias: false, depth: false, stencil: false, powerPreference: 'low-power' })
    const p = gl && program(gl)
    if (!p) return undefined
    const at = Object.fromEntries(['S', 'D', 'T', 'W', 'R', 'B'].map((n) => [n, gl.getUniformLocation(p, n)]))
    const pixel = new Uint8Array(4)
    let raf = 0
    let last = 0
    let time = 0
    let near = false
    let slow = 0
    let timed = 0
    let lost = false

    const paint = () => {
      gl.uniform1f(at.T, time)
      gl.drawArrays(gl.TRIANGLES, 0, 3)
    }
    // Times a whole frame, the graphics card's part included.
    const cost = () => {
      const from = performance.now()
      paint()
      gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, pixel)
      return performance.now() - from
    }
    const size = () => {
      if (lost) return
      const w = el.offsetWidth
      const h = el.offsetHeight
      if (!w || !h) return
      const zoom = el.getBoundingClientRect().width / w || 1
      const box = el.getBoundingClientRect()
      const demo = frame.getBoundingClientRect()
      const r = Math.min(1, Math.sqrt(MAX_PIXELS / (w * h)))
      el.width = Math.round(w * r)
      el.height = Math.round(h * r)
      gl.viewport(0, 0, el.width, el.height)
      // The canvas runs on under the opening; the colours keep to the opening's own height.
      const under = Math.max(0, h - el.parentElement.offsetHeight)
      gl.uniform2f(at.S, w, h - under)
      gl.uniform1f(at.B, under)
      gl.uniform4f(at.D, ...[demo.left - box.left, demo.top - box.top, demo.right - box.left, demo.bottom - box.top].map((v) => v / zoom))
      gl.uniform1f(at.W, Math.min(1, Math.max(0, (w - 768) / 512)))
      gl.uniform1f(at.R, r)
      paint()
      setDrawn(true)
    }
    const tick = (now) => {
      raf = requestAnimationFrame(tick)
      if (now - last < FRAME_MS - 2) return
      time += Math.min(now - last, 100) / 1000 * .6
      last = now
      // The first few frames are timed; three slow ones and the picture rests where it is.
      if (timed < 12) {
        timed += 1
        if (cost() > SLOW_MS) slow += 1
        if (slow === 3) { cancelAnimationFrame(raf); raf = 0 }
      } else paint()
    }
    const run = () => {
      const on = near && !document.hidden && !reduced && !rest.current && !lost && slow < 3
      if (on && !raf) { last = performance.now(); raf = requestAnimationFrame(tick) }
      if (!on && raf) { cancelAnimationFrame(raf); raf = 0 }
    }
    const onLost = () => { lost = true; setDrawn(false); run() }

    rerun.current = run
    size()
    const sizes = new ResizeObserver(size)
    sizes.observe(el)
    sizes.observe(frame)
    const seen = new IntersectionObserver((entries) => { near = entries.at(-1).isIntersecting; run() })
    seen.observe(el)
    document.addEventListener('visibilitychange', run)
    el.addEventListener('webglcontextlost', onLost)
    return () => {
      rerun.current = null
      cancelAnimationFrame(raf)
      sizes.disconnect()
      seen.disconnect()
      document.removeEventListener('visibilitychange', run)
      el.removeEventListener('webglcontextlost', onLost)
    }
  }, [frame, reduced])

  useEffect(() => {
    rest.current = paused || !ready
    rerun.current?.()
  }, [paused, ready])

  return <canvas ref={canvas} className="hh-mesh" data-drawn={(drawn && ready) || undefined} aria-hidden="true" />
}
