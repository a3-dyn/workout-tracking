# WorkoutTracker

Explore trainer-led workout plans with guided exercise cues and muscle targeting, then track training volume, cardio duration, and personal records. Requires Google Sign-In and stores your data privately in a Google Sheet (`WorkoutTracker Data`) in your own Google Drive.

## Setup (Google Sign-In & Sheets)

1. Go to the [Google Cloud Console](https://console.cloud.google.com/) and create (or select) a project.
2. Enable both APIs under **APIs & Services → Library**:
   - **Google Sheets API**
   - **Google Drive API**
3. Configure **APIs & Services → OAuth consent screen**:
   - Choose **External**.
   - Add your app name and email.
   - Add scopes: `openid`, `email`, `profile`, and `https://www.googleapis.com/auth/drive.file`.
   - While in **Testing** status, add your Google account (and any other users) under **Test users**.
4. Create credentials under **APIs & Services → Credentials → Create Credentials → OAuth client ID**:
   - Application type: **Web application**.
   - Under **Authorized JavaScript origins**, add the exact URL(s) you serve the app from (e.g. `http://localhost:5500`, `http://127.0.0.1:5500`, or `https://yourusername.github.io`).
5. Copy the generated **Client ID** into [js/config.js](js/config.js):
   ```js
   export const GOOGLE_CONFIG = {
       clientId: 'YOUR_CLIENT_ID.apps.googleusercontent.com',
       spreadsheetTitle: 'WorkoutTracker Data',
   };
   ```

## Running Locally

Because ES modules and Google OAuth require HTTP/HTTPS (not `file://`), serve the folder with a local web server:

```bash
python -m http.server 5500
```

Then open `http://localhost:5500` in your browser.

To skip Google OAuth during local development, append `?dev=1`:

```
http://localhost:5500/?dev=1
```

This only activates on `localhost`, `127.0.0.1`, or `[::1]` and stores workouts (seeded with demo data) in `localStorage`. It is ignored on deployed hosts like GitHub Pages.

## Google Sheet Structure

On first login, the app creates a spreadsheet named `WorkoutTracker Data` with two tabs:

- **Workouts**: `id`, `title`, `date`, `category`, `notes`, `createdAt`, `updatedAt`
- **Exercises**: `workoutId`, `type`, `name`, `sets`, `reps`, `weight`, `duration`, `distance`

Weights are stored canonically in `lbs` so toggling between `LBS` and `KG` converts cleanly without drift.
