import { createContext } from 'react'

/** Lets a scene that draws itself smaller than the stage's scale say by how much, so the size label stays true. */
export const SceneShrinkContext = createContext(null)
