# School Shuffle — iPhone App Build Plan

## 1. Product summary

School Shuffle is an iPhone companion app for teachers who want to play their existing Apple Music playlists in class without unexpectedly playing inappropriate songs.

The teacher opens Apple Music as usual, but starts classroom playback through School Shuffle. The app scans the selected playlist, removes tracks that do not meet the selected safety profile, and sends a temporary filtered queue to Apple Music. The original playlist is never edited or deleted.

Primary action: **Start School Shuffle**

Primary control: **School Mode on/off**

## 2. Background and constraints

Apple Music does not offer a normal third-party plug-in that runs inside its interface. The app must therefore use Apple Music’s public MusicKit APIs.

MusicKit can request permission to access a person’s Apple Music data and can use `SystemMusicPlayer` to control the system Music app’s playback queue. The app must request permission before accessing the library and include a clear music-usage explanation.

Important behavior:

- The app can set a filtered queue before playback begins.
- The app should not promise to inspect or restore every item in an existing Apple Music queue.
- The teacher should start filtered playback from School Shuffle, rather than tapping Apple Music’s own Shuffle button and expecting a background filter to intercept it.
- Turning School Mode off stops School Shuffle from changing future playback. It does not necessarily reconstruct the exact queue that existed before School Shuffle started.

Official references:

- [MusicKit](https://developer.apple.com/musickit/)
- [MusicAuthorization.request](https://developer.apple.com/documentation/musickit/musicauthorization/request%28%29)
- [SystemMusicPlayer](https://developer.apple.com/documentation/musickit/systemmusicplayer)
- [SystemMusicPlayer queue](https://developer.apple.com/documentation/musickit/systemmusicplayer/queue)

## 3. Version 1 scope

Build an iPhone app for Apple Music only.

### Required features

1. Welcome screen explaining that playlists are not changed.
2. Apple Music permission flow.
3. School Mode toggle.
4. Age profile selector:
   - Early elementary
   - 8–10 years
   - 11–13 years
   - Custom
5. Filter settings:
   - Explicit/profanity
   - Sexual references
   - Drug references
   - Violence
   - Discriminatory language
   - Alcohol references
6. Playlist picker for the user’s Apple Music library.
7. Pre-play scan showing:
   - total tracks;
   - allowed tracks;
   - held-out tracks;
   - reasons for exclusion.
8. **Start School Shuffle** button.
9. Temporary filtered queue sent to Apple Music’s system player.
10. Current song display and a clear “School Mode is active” status.
11. Stop/turn-off control.
12. Local settings persistence, with no account required for School Shuffle itself.

### Explicitly out of scope for version 1

- Spotify integration.
- Full lyrics scraping.
- Background monitoring of arbitrary Apple Music playback.
- Editing or deleting original playlists.
- Guaranteed restoration of an unknown pre-existing queue.
- Automatic classification of every song based only on title or artist.

## 4. Architecture

```text
SwiftUI screens
       |
SchoolModeViewModel
       |
SafetyPolicyEngine ---- Local Rules Store
       |
AppleMusicService ----- MusicKit authorization, library, metadata, queue
       |
SystemMusicPlayer
```

### Suggested project structure

```text
SchoolShuffle/
├── App/
│   └── SchoolShuffleApp.swift
├── Models/
│   ├── SafetyProfile.swift
│   ├── SongDecision.swift
│   └── PlaylistSummary.swift
├── Services/
│   ├── AppleMusicService.swift
│   ├── SafetyPolicyEngine.swift
│   └── SettingsStore.swift
├── ViewModels/
│   └── SchoolModeViewModel.swift
├── Views/
│   ├── WelcomeView.swift
│   ├── SchoolModeView.swift
│   ├── ProfilePickerView.swift
│   ├── PlaylistPickerView.swift
│   ├── ScanResultsView.swift
│   └── ActiveShuffleView.swift
└── Resources/
    └── Assets.xcassets
```

### Main responsibilities

`AppleMusicService`

- Request MusicKit authorization.
- Load the user’s library playlists.
- Load playlist entries and content-rating metadata.
- Set a filtered queue on `SystemMusicPlayer.shared`.
- Start, pause, and stop playback.
- Publish the currently playing item.

`SafetyPolicyEngine`

- Convert a selected profile into rules.
- Mark tracks as allowed, blocked, or unknown.
- Block explicit tracks immediately.
- Apply user blocklists and allowlists.
- Treat unknown ratings as blocked in strict mode.

`SchoolModeViewModel`

- Own the screen state.
- Coordinate authorization, playlist selection, scanning, and queue creation.
- Keep the UI from calling MusicKit directly.
- Expose loading, error, empty, and active-playback states.

`SettingsStore`

- Store the selected profile and rules locally using `AppStorage` or a small Codable store.
- Never store Apple Music passwords or raw authorization secrets.

## 5. Filtering and AI strategy

### Version 1: deterministic safety

Start with rules that can be explained to a teacher:

- Apple Music explicit/content-rating metadata.
- User-maintained blocked songs and artists.
- User-maintained allowed songs and artists.
- Optional title/artist keyword rules, clearly labeled as imperfect.

Default behavior should be conservative:

```text
known explicit       -> block
known clean          -> allow, subject to custom rules
unknown/unrated      -> hold out in Strict Mode
manual allow         -> allow unless marked explicit
manual block         -> block
```

### AI: version 2 enhancement

AI can classify lyrics into profanity, sexual content, drug references, violence, discriminatory language, and alcohol references, but only when the app has a lawful source for the lyrics.

Do not scrape lyrics from websites. Use a licensed lyrics provider or lyrics supplied by the user. Do not send full lyrics to an AI service by default. Prefer local processing or a server that minimizes retention.

The AI result should be an input to the policy engine, not the final authority:

```text
high-confidence unsafe -> block
high-confidence safe   -> allow only if metadata is also acceptable
uncertain               -> hold out and show for review
```

The app must show the reason for a decision and allow a teacher to override a non-explicit AI decision. Strict Mode should favor false positives over false negatives.

## 6. Future provider architecture

After Apple Music works, add a provider protocol:

```swift
protocol MusicProvider {
    var name: String { get }
    func authorize() async throws
    func libraryPlaylists() async throws -> [PlaylistSummary]
    func tracks(in playlist: PlaylistSummary) async throws -> [TrackMetadata]
    func startFilteredPlayback(with tracks: [TrackMetadata]) async throws
    func stopSchoolPlayback() async
}
```

Then implement:

- `AppleMusicProvider` using MusicKit.
- `SpotifyProvider` using OAuth 2.0 Authorization Code with PKCE and Spotify playback APIs.

Spotify requires user authorization scopes and Premium for playback commands. Its public API can read playback state and skip/control the active Spotify device, but it does not provide the same native queue ownership as Apple’s `SystemMusicPlayer`.

## 7. Xcode-ready build brief

> Build an iPhone SwiftUI app called School Shuffle. It is an Apple Music companion for classroom playback. The user authorizes Apple Music, selects a library playlist, chooses a safety profile, scans the playlist, reviews allowed and held-out tracks, and taps Start School Shuffle. Use MusicKit and SystemMusicPlayer to set a temporary filtered playback queue. Never edit or delete the original playlist. Add a School Mode toggle and an Active Shuffle screen showing the current song and filter status. Use MVVM with separate AppleMusicService, SafetyPolicyEngine, SettingsStore, and SchoolModeViewModel types. Use deterministic explicit-content filtering first. Treat unknown ratings as blocked in Strict Mode. Design the code so Spotify can later be added behind a MusicProvider protocol. Keep the UI calm, clear, and teacher-friendly, with visible reasons for every excluded track. Do not scrape lyrics, add Spotify yet, or claim to monitor arbitrary Apple Music playback in the background.

## 8. How a teacher would use the finished app

1. Install School Shuffle.
2. Open it and allow Apple Music access.
3. Choose an age profile.
4. Select a playlist.
5. Review the scan summary.
6. Tap **Start School Shuffle**.
7. Apple Music plays the filtered temporary queue.
8. Turn School Mode off when class is over.

