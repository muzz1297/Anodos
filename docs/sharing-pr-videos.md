# Sharing PR videos with friends (planned)

**Not built yet.** Today, filmed sets stay on the phone (README, "Filming sets"). This is
the plan for the next step: letting friends watch the video of a new personal record in
the activity feed.

## What the user sees

1. A filmed set turns out to be a new personal record. Under Personal Records, its card
   gets a SHARE WITH FRIENDS button next to WATCH YOUR RECORD.
2. The first time, the app explains that all their friends will be able to watch it, and
   that it is stored online from then on.
3. The upload shows its progress. If it fails, the video is still on the phone and the
   button comes back.
4. Friends see a play button next to the record in the activity feed.
5. The owner can stop sharing at any time. That deletes the online copy, not the one on
   the phone.

Sharing is always one video at a time. Turning on activity sharing must never upload
videos by itself.

## Before starting

- The backend is online ([guide](going-online.md)).
- Someone reads reports regularly. Videos make this more important, see below.
- Decide the open questions at the end.

## What it costs

A 40-second video takes about 20 MB with today's settings. Supabase's prices on
31 December 2026 ([current prices](https://supabase.com/pricing)):

| | Free | Pro, from $25 a month |
| --- | --- | --- |
| Storage | 1 GB, about 50 videos | 100 GB, about 5,000 videos. Then $0.0213 per GB |
| Watching (egress) | 5 GB a month, about 250 views | 250 GB a month, about 12,500 views. Then $0.09 per GB |
| Largest file | 50 MB | 500 GB |

The app's photos and its data use the same egress. The free plan is enough for trying it
out with friends, not for a public launch. To keep costs down:

- Limit shared videos to 60 seconds (about 30 MB), and set the same limit on the bucket.
- Only allow the video of a current record. When a new record replaces it, delete the old
  online copy. That is at most one video per exercise and person.

## Backend

**Storage.** A new bucket, `pr-videos`. It must be **private**, unlike `profile-photos`:
anyone with the address of a public file can open it, even after a friend is removed. Set
its size limit and allow only `video/mp4` and `video/quicktime`.

**Database.** A new table, `RecordVideo`:

| Field | Meaning |
| --- | --- |
| `id`, `user_id` | Deleted together with the user (`onDelete: Cascade`) |
| `exercise_id`, `weight`, `reps` | The record it shows, in kg |
| `workout_exercise_id` | Where it appears in the feed |
| `path` | The file in the bucket: `<user id>/<random>.mp4` |
| `bytes`, `status` | `UPLOADING` or `READY` |
| `created_at` | |

**Requests**

| Request | What it does |
| --- | --- |
| `POST /api/record-videos` | Checks that the lift is the user's current record, creates the row and returns a signed upload address |
| `POST /api/record-videos/:id/ready` | Checks that the file is there, with the right size and type, and makes it visible |
| `GET /api/record-videos/:id/watch` | Returns an address that works for a few minutes, only to the owner and their friends |
| `DELETE /api/record-videos/:id` | Deletes the file and the row |

- The phone uploads straight to Supabase, not through our server. `profile-photo` keeps
  the whole file in the server's memory, which is fine for a photo but not for videos.
- Supabase's signed upload addresses are
  [valid for 2 hours](https://supabase.com/docs/reference/javascript/storage-from-createsigneduploadurl).
  For files over 6 MB it recommends
  [resumable uploads](https://supabase.com/docs/guides/storage/uploads/resumable-uploads),
  which also cope better with a weak connection in the gym.
- `watch` has to check the friendship every time. Removing or blocking someone then ends
  their access as soon as the address they have expires.
- `GET /api/activity` returns the video's `id` with the record, never its address.
- Limit how many videos a user can upload per day.

**Cleaning up**

- `server/src/lib/deleteAccount.ts` must also empty the user's folder in `pr-videos`,
  before it deletes the user, as it does for photos. It lists at most 1,000 files.
- A daily job deletes rows that are still `UPLOADING` after a day, and their files.

## App

- `src/services/liftVideos.ts` already finds the video of a record (`videoOfRecord`) and
  its file (`videoUri`).
- `src/store/videoStore.ts`: add the online `id` to `LiftVideo`, so that the app knows
  what is shared.
- Upload with `File.upload` from `expo-file-system`. It reports the progress and can be
  cancelled.
- `src/components/ActivityItem.tsx`: a play button next to the record. Load the video only
  when someone taps it, because every view costs egress and mobile data.
- `src/components/LiftPlayer.tsx` can play an online address too, but its error message
  is about a file on the phone. It draws the weight at the start of the video, so friends
  see it too if the app passes it the weight of the record.

## Rules and safety

Videos that friends can watch are "user generated content" for Google Play. Its
[policy](https://support.google.com/googleplay/android-developer/answer/9876937) asks for:

- **Terms** that users accept before they upload, and that say what isn't allowed. The
  Terms need a section about videos.
- **Reporting content, not only people.** Add REPORT to the video itself, and a
  `record_video_id` to the `Report` table and the email.
- **Blocking users.** This exists.
- **Acting on reports.** `npm run remove-user` deletes a whole account. Add a command that
  deletes one video.

Other people in the gym may be in the picture, so remind the user of that before sharing.

Change these together with the code:

- **Privacy policy** (`server/src/lib/privacyPage.ts`): it says that videos never leave the
  phone, in "In short" and in "The camera". Also change "What we collect" and "What other
  users see".
- **App texts:** `FilmSetScreen`, `PersonalRecordsScreen`, `HelpScreen` and the camera text in
  `app.json` say the same.
- **Data safety form** ([guide](play-store.md#5-data-safety)): add Videos, optional, for app
  functionality. Also change the note about the camera and the store description.

## Tests

- Only the owner and their friends can watch. A stranger, a removed friend and a blocked
  person can't.
- Nobody can share a lift that isn't their record, or finish someone else's upload.
- Deleting the video, the account or a replaced record also deletes the file.
- On a real phone: a lost connection during the upload, and leaving the app during it.

## Open questions

- Does watching need Compete, or is it free like the activity feed?
- Should PR battles show the videos too?
- Should videos have sound? That needs the microphone permission, and voices of other
  people would be in them.
- Do shared videos stay until the record is beaten, or disappear after some time?
