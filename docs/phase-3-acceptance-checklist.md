# MediaPark Phase 3 — Release and device acceptance checklist

**Target:** https://mediapark.onrender.com  
**Scope:** Registration, sign-in, password recovery, session persistence, My Space, and responsive behavior on phones/tablets/desktops.

> Check an item only after testing it on the deployed site. A successful TypeScript/Vite build is not a substitute for real browser, device, or account testing.

## A. Registration and profile creation

- [ ] Create an account with a new, valid email address and a valid username.
- [ ] Confirm signup completes without an email-confirmation step (requires Supabase email confirmation to remain disabled).
- [ ] Confirm the user is signed in immediately after successful signup.
- [ ] Confirm a profile row exists for the new Auth user and the profile page loads without an empty-profile error.
- [ ] Try a username already in use with the same letter case; confirm a clear duplicate-username message.
- [ ] Try a username already in use with different letter case; confirm it is rejected as a duplicate.
- [ ] Try invalid username characters and too-short/too-long usernames; confirm inline validation.
- [ ] Try mismatched passwords; confirm signup is blocked with a clear message.
- [ ] Try an already-registered email; confirm the user is guided to Sign in without exposing sensitive account details.
- [ ] Confirm a failed signup does not leave a partially created profile or an unusable account.

## B. Sign-in, sign-out, and session recovery

- [ ] Sign in with a valid existing account.
- [ ] Try an incorrect password; confirm a useful error and that the form remains usable.
- [ ] Refresh the page while signed in; confirm the session is restored.
- [ ] Close and reopen the browser/app while signed in; confirm session restoration follows the configured Supabase persistence policy.
- [ ] Sign out; confirm protected pages are no longer accessible.
- [ ] Sign back in; confirm the same profile and saved cloud projects remain available.
- [ ] Confirm public Discover content remains accessible while signed out.
- [ ] Confirm protected actions request authentication and return the user to the intended feature after sign-in.

## C. Password recovery

- [ ] Request a password reset using a valid account email.
- [ ] Confirm the reset email arrives and its link opens the deployed MediaPark domain, not localhost.
- [ ] Complete the password reset and sign in with the new password.
- [ ] Confirm invalid or expired reset links show a recoverable message.

## D. My Space and project continuity

- [ ] Open My Space while signed in.
- [ ] Confirm the dashboard shows the current user's posted videos/content and projects, not animal placeholder cards.
- [ ] Confirm an account with no posts/projects shows a helpful empty state.
- [ ] Open a saved project, make a harmless change, save, refresh, and reopen it.
- [ ] Confirm another user's private content is not exposed.

## E. Responsive device checks

Test each viewport using a real device where possible; browser responsive emulation is a useful secondary check.

- [ ] Small Android phone: 320–360 CSS px wide, portrait.
- [ ] Android phone: 360–390 CSS px wide, portrait.
- [ ] Android phone: landscape.
- [ ] Tablet: 600–900 CSS px wide.
- [ ] Desktop/laptop: 1280 CSS px wide or greater.
- [ ] No page-wide horizontal overflow or clipped primary actions.
- [ ] Signup/sign-in fields and buttons fit the viewport and remain usable with the on-screen keyboard open.
- [ ] Password visibility, tab switching, validation feedback, and reset controls are reachable by touch and keyboard.
- [ ] Mobile menu opens, closes, and does not cover the active content unexpectedly.
- [ ] My Space cards and project lists wrap without overlapping.
- [ ] Video Studio and Audio Studio controls remain reachable; timeline and preview do not obscure key actions.
- [ ] Respect device safe areas and browser zoom/text scaling.

## F. Production and regression checks

- [ ] GitHub pull-request build/type-check passes.
- [ ] Render deploy for the merged commit reaches `live`.
- [ ] Open the deployed home page in a fresh browser session.
- [ ] Check browser console and network requests for auth/profile errors.
- [ ] Confirm Supabase redirect URLs use `https://mediapark.onrender.com` and no production flow redirects to localhost.
- [ ] Review the outstanding npm critical-severity advisory and record the affected package and safe remediation before changing dependencies.

## Test record

| Item | Record |
| --- | --- |
| Tester/device | |
| Browser and version | |
| Screen size / orientation | |
| Test date | |
| Account type used | Use a test account; never record passwords or reset tokens. |
| Failed checklist item(s) | |
| Error text / screenshot reference | |
| Commit / Render deployment checked | |

## Release decision

- [ ] All critical registration, sign-in, sign-out, and session checks pass.
- [ ] Small-phone and desktop checks pass.
- [ ] No unresolved critical data-access or account-creation defect remains.
- [ ] Phase 3 is approved for release.
