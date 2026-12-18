declare global {
  interface Window { MusicKit: any; }
}

type Playlist = { id: string; attributes?: { name?: string; trackCount?: number } };
type Track = { id: string; attributes?: { name?: string; artistName?: string; contentRating?: "clean" | "explicit" } };

const developerToken = "PASTE_YOUR_APPLE_MUSIC_DEVELOPER_TOKEN_HERE";
let music: any;
let selectedTracks: Track[] = [];

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const connectButton = $("connect");
const status = $("status");
const workspace = $("workspace");
const playlistSelect = $("playlist");
const scanButton = $("scan");
const results = $("results");
const trackList = $("track-list");
const createButton = $("create");
const copyName = $("copy-name");

function setStatus(message: string, error = false): void {
  status.textContent = message;
  status.classList.toggle("error", error);
}

async function connect(): Promise<void> {
  if (developerToken.includes("PASTE_")) {
    setStatus("Add a MusicKit developer token in src/main.ts first.", true);
    return;
  }
  try {
    window.MusicKit.configure({ developerToken, app: { name: "Classroom Mix", build: "1.0.0" } });
    music = window.MusicKit.getInstance();
    await music.authorize();
    connectButton.textContent = "Connected";
    connectButton.disabled = true;
    workspace.classList.remove("hidden");
    setStatus("Connected. Select a playlist to begin.");
    await loadPlaylists();
  } catch (error) {
    setStatus(error instanceof Error ? error.message : "Apple Music authorization failed.", true);
  }
}

async function loadPlaylists(): Promise<void> {
  playlistSelect.innerHTML = "<option>Loading playlists…</option>";
  const response = await music.api.music("/v1/me/library/playlists", { limit: 100 });
  const playlists = (response.data ?? []) as Playlist[];
  playlistSelect.innerHTML = playlists.length
    ? playlists.map((item) => `<option value="${item.id}">${escapeHtml(item.attributes?.name ?? "Untitled playlist")}</option>`).join("")
    : "<option>No playlists found</option>";
}

async function scan(): Promise<void> {
  const id = playlistSelect.value;
  if (!id) return;
  scanButton.disabled = true;
  scanButton.textContent = "Scanning…";
  try {
    const response = await music.api.music(`/v1/me/library/playlists/${id}/tracks`, { limit: 100 });
    const tracks = (response.data ?? []) as Track[];
    selectedTracks = tracks.filter((track) => track.attributes?.contentRating !== "explicit" && track.attributes?.contentRating !== undefined);
    const excluded = tracks.length - selectedTracks.length;
    $("track-count").textContent = `${tracks.length} tracks`;
    $("safe-count").textContent = `${selectedTracks.length} safe`;
    trackList.innerHTML = tracks.map((track) => {
      const rating = track.attributes?.contentRating;
      const included = rating !== "explicit" && rating !== undefined;
      return `<div class="track ${included ? "" : "excluded"}"><span>${escapeHtml(track.attributes?.name ?? "Untitled")}</span><small>${escapeHtml(track.attributes?.artistName ?? "Unknown artist")} · ${included ? "included" : rating === "explicit" ? "explicit — excluded" : "unrated — review"}</small></div>`;
    }).join("");
    $("result-message").textContent = excluded ? `${excluded} track${excluded === 1 ? "" : "s"} held out by the strict filter.` : "All tracks have a clean rating.";
    results.classList.remove("hidden");
    createButton.disabled = selectedTracks.length === 0;
  } catch (error) {
    setStatus(error instanceof Error ? error.message : "Could not scan this playlist.", true);
  } finally {
    scanButton.disabled = false;
    scanButton.textContent = "Scan playlist";
  }
}

async function createSafeCopy(): Promise<void> {
  createButton.disabled = true;
  createButton.textContent = "Creating…";
  try {
    const body = { attributes: { name: copyName.value.trim() || "Classroom Mix", description: "A classroom-safe copy created by Classroom Mix." } };
    const created = await music.api.music("/v1/me/library/playlists", { method: "POST", body: JSON.stringify(body) });
    const newId = created.data?.[0]?.id;
    if (!newId) throw new Error("Apple Music did not return the new playlist.");
    await music.api.music(`/v1/me/library/playlists/${newId}/tracks`, { method: "POST", body: JSON.stringify({ data: selectedTracks.map((track) => ({ id: track.id, type: "library-songs" })) }) });
    $("result-message").textContent = `Created “${copyName.value}” with ${selectedTracks.length} tracks. Your original playlist was not changed.`;
  } catch (error) {
    $("result-message").textContent = error instanceof Error ? error.message : "Could not create the safe copy.";
    createButton.disabled = false;
  } finally {
    createButton.textContent = "Create safe copy";
  }
}

function escapeHtml(value: string): string {
  return value.replace(/[&<>'"]/g, (character) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", "'": "&#39;", '"': "&quot;" }[character] ?? character));
}

connectButton.addEventListener("click", () => void connect());
scanButton.addEventListener("click", () => void scan());
createButton.addEventListener("click", () => void createSafeCopy());
