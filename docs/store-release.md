# Mobile store release

The Expo app uses the Django API at https://kudya.pythonanywhere.com/api. Android and iOS share the application identifier `com.ludmilpaulo.seniorinterviewstudio`. Confirm availability in both developer consoles before creating the first store records. Changing an identifier after publication requires a new listing.

## Prepare the backend

Deploy the latest Django code to PythonAnywhere, install requirements if changed, run migrations, and reload the web app. Verify registration, login, saving records and account deletion against a disposable test account. The deletion endpoint is POST /api/auth/delete/ with a bearer token and password. Do not use your primary account for the deletion test.

## Build

From `apps/mobile`:

```sh
npx eas-cli login
npx eas-cli init
npx eas-cli build --platform all --profile production
```

EAS will request signing credentials. Use the Expo credential manager or the appropriate developer account. Never commit credentials, service account JSON, signing keys, or tokens. Commit the project ID inserted into app.json after initialization.

## Store preparation

Create the matching app records in Google Play Console and App Store Connect. Supply screenshots captured from real builds, contact details, age/content ratings, data safety and privacy disclosures, and any required agreements. The privacy URL is https://ludmilpaulo.github.io/senior-interview-studio/privacy.html and the deletion URL is https://ludmilpaulo.github.io/senior-interview-studio/delete-account.html. Review these against actual data practices before submission.

Suggested description

Practice senior software engineering interviews with a structured question bank, timed coding challenges, line-by-line explanations, mock sessions and progress reviews. Focus on React, TypeScript, Django, React Native, Tailwind CSS and PostgreSQL. Save answers and feedback to your account and adjust your role plan as your goals change.

## Submit

After a successful build and setup of store credentials:

```sh
npx eas-cli submit --platform android --profile production --latest
npx eas-cli submit --platform ios --profile production --latest
```

Android defaults to the internal track. Complete any required testing and promote the approved release in Play Console. For iOS, complete App Store Connect metadata and submit the build for review. Store approval and public release remain subject to the stores' review processes.
