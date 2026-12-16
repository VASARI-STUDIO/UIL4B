// The ID token of the signed-in user, or null when nobody is signed in.
//
// `load` resolves when the Firebase SDK has loaded, which is not when the
// saved session has been restored: until authStateReady() settles,
// currentUser is null even in a signed-in browser. Reading it straight
// after the load would tell a signed-in user they are not signed in.
export async function currentIdToken(load) {
  const { auth } = await load()
  await auth.authStateReady()
  return auth.currentUser ? auth.currentUser.getIdToken() : null
}
