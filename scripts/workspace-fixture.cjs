// Only Chromium loads this replacement for the Vite development identity module.
module.exports = (page) => page.route("**/@clerk_react.js*", route => route.fulfill({
  contentType: "text/javascript",
  body: `
    export const ClerkProvider=({children})=>children;
    export const ClerkLoaded=ClerkProvider, ClerkLoading=()=>null, ClerkFailed=()=>null;
    export const Show=({when,children})=>when==="signed-in"?children:null;
    export const SignIn=()=>null, SignUp=()=>null;
    export const useClerk=()=>({});
    export const useUser=()=>({isLoaded:true,user:{
      id:"fixture", firstName:"Tester", fullName:"Tester Example",
      primaryEmailAddress:{emailAddress:"tester@example.com",verification:{status:"verified"}}
    }});
  `,
}));
