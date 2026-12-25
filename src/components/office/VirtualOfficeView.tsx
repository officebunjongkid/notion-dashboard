"use client";

import dynamic from "next/dynamic";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { RealtimeChannel } from "@supabase/supabase-js";
import {
  Bell,
  Clock,
  Coffee,
  Gamepad2,
  LogIn,
  LogOut,
  Mic,
  MicOff,
  Shirt,
  Video,
  VideoOff,
  Volume2,
  X,
} from "lucide-react";
import {
  ARCADE_GAMES,
  type ArcadePacket,
  type ArcadeTabId,
} from "@/components/office/games/types";

const ArcadeHubModal = dynamic(
  () =>
    import("@/components/office/games/ArcadeHubModal").then(
      (m) => m.ArcadeHubModal
    ),
  { ssr: false }
);
import {
  formatBangkokTime,
  formatDurationThai,
  formatThaiDateTime,
  toBangkokDateIso,
} from "@/lib/date";
import {
  createSupabaseBrowserClient,
  isSupabaseConfigured,
} from "@/lib/supabase";
import {
  ABSENT_STATUSES,
  ACCS,
  DEFAULT_LOOK,
  HAIR_COLORS,
  HAIRS,
  OFFICE_MAP_HEIGHT,
  OFFICE_MAP_WIDTH,
  OFFICE_TEAM,
  OFFICE_ZONES,
  OUTFIT_COLORS,
  OUTFITS,
  PERSONAL_ROOMS,
  RING_COOLDOWN_MS,
  SKINS,
  STATUS_INFO,
  VOICE_DISTANCE,
  WALK_SPEED,
  cleanLook,
  cleanText,
  meetingLinkLabel,
  resolveDeskForUser,
  roomAt,
  safeZoomUrl,
  zoneAt,
  type AvatarLook,
  type MeetingLiveInfo,
  type MeetingRoomState,
  type OfficeStatus,
  type OfficeZone,
} from "@/lib/virtual-office/office-layout";
import {
  OFFICE_THEMES,
  OFFICE_THEME_MAP,
  drawThemedAvatar,
  drawThemedClock,
  paintThemedOfficeMap,
  type OfficeThemeId,
} from "@/lib/virtual-office/office-themes";
import type {
  AttendanceSnapshot,
  WorkMode,
  WorkSessionRecord,
} from "@/types/attendance";
import type { AppUser } from "@/types/auth";
import "./virtual-office.css";

const CHANNEL_TOPIC = "bunjongkid-office";
const LOOK_STORAGE_KEY = "bk-look";
const THEME_STORAGE_KEY = "bk-office-theme";
const OFFICE_FONT =
  "'Sukhumvit Set', 'Sukhumvit', 'Anuphan', -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif";
const ICE_CONFIG: RTCConfiguration = (() => {
  const servers: RTCIceServer[] = [{ urls: "stun:stun.l.google.com:19302" }];
  const turnUrl = process.env.NEXT_PUBLIC_TURN_URL;
  if (turnUrl) {
    servers.push({
      urls: turnUrl,
      ...(process.env.NEXT_PUBLIC_TURN_USER
        ? {
            username: process.env.NEXT_PUBLIC_TURN_USER,
            credential: process.env.NEXT_PUBLIC_TURN_PASS ?? "",
          }
        : {}),
    });
  }
  return { iceServers: servers };
})();
const MOVE_BROADCAST_MS = 120; // ~8/s max per walking user (well within Supabase Free broadcast limit)
const PRESENCE_MIN_GAP_MS = 3500; // hard 3.5s floor — guarantees zero ClientPresenceRateLimitReached kicks

interface OfficeUser {
  id: string;
  name: string;
  role: string;
  x: number;
  y: number;
  face: 1 | -1;
  status: OfficeStatus;
  mode: WorkMode | null;
  look: AvatarLook;
  movedAt?: number;
  bubble?: string;
  bubbleT?: number;
}

interface PresencePayload {
  userId: string;
  name: string;
  role: string;
  x: number;
  y: number;
  face: 1 | -1;
  status: OfficeStatus;
  mode: WorkMode | null;
  look: AvatarLook;
}

interface ChatItem {
  id: string;
  kind: "chat" | "sys" | "ring";
  name?: string;
  scope?: "all" | "zone";
  zone?: string;
  text: string;
  t: number;
}

interface PrivateChatItem {
  id: string;
  from: string;
  name: string;
  toNames: string;
  text: string;
  invite: boolean;
  place: string;
  outgoing: boolean;
  t: number;
}

interface PeerEntry {
  pc: RTCPeerConnection;
  room: OfficeZone;
  signals: Promise<void>;
  localIce: RTCIceCandidateInit[];
  pendingIce: RTCIceCandidateInit[];
  sentDescription: boolean;
  audio: HTMLAudioElement;
  audioBlocked: boolean;
}

interface VideoTile {
  id: string;
  name: string;
  stream: MediaStream;
  muted: boolean;
}

export interface OfficeNotification {
  title: string;
  body: string;
  tab: "public" | "private";
  kind: "chat" | "ring";
}

interface VirtualOfficeViewProps {
  currentUser: AppUser;
  accentColor: string;
  isActive?: boolean;
  onUnreadChange?: (count: number) => void;
  onNotify?: (notice: OfficeNotification) => void;
}

let sharedAudioCtx: AudioContext | null = null;

function playNotifyChime(kind: "chat" | "ring") {
  if (typeof window === "undefined") return;
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext })
        .webkitAudioContext;
    if (!AudioCtx) return;
    if (!sharedAudioCtx || sharedAudioCtx.state === "closed") {
      sharedAudioCtx = new AudioCtx();
    }
    const ctx = sharedAudioCtx;
    if (ctx.state === "suspended") void ctx.resume();
    const now = ctx.currentTime;
    const notes = kind === "ring" ? [880, 1174, 880] : [660, 880];
    notes.forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(freq, now + i * 0.11);
      gain.gain.setValueAtTime(0.08, now + i * 0.11);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + i * 0.11 + 0.18);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + i * 0.11);
      osc.stop(now + i * 0.11 + 0.2);
    });
  } catch {
    // Ignore autoplay restrictions
  }
}

function loadStoredLook(): AvatarLook {
  if (typeof window === "undefined") return { ...DEFAULT_LOOK };
  try {
    const raw = window.localStorage.getItem(LOOK_STORAGE_KEY);
    return raw ? cleanLook(JSON.parse(raw) as Partial<AvatarLook>) : { ...DEFAULT_LOOK };
  } catch {
    return { ...DEFAULT_LOOK };
  }
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
  fill?: string,
  stroke?: string,
  lw = 2
) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
  if (fill) {
    ctx.fillStyle = fill;
    ctx.fill();
  }
  if (stroke) {
    ctx.strokeStyle = stroke;
    ctx.lineWidth = lw;
    ctx.stroke();
  }
}

function drawCircle(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  r: number,
  fill: string
) {
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fillStyle = fill;
  ctx.fill();
}

function fitCanvasText(
  ctx: CanvasRenderingContext2D,
  txt: string,
  maxW: number
): string {
  if (ctx.measureText(txt).width <= maxW) return txt;
  let out = txt;
  while (out.length > 1 && ctx.measureText(`${out}…`).width > maxW) {
    out = out.slice(0, -1);
  }
  return `${out}…`;
}

function VideoStreamTile({ tile }: { tile: VideoTile }) {
  const ref = useRef<HTMLVideoElement | null>(null);
  useEffect(() => {
    if (ref.current) ref.current.srcObject = tile.stream;
  }, [tile.stream]);
  return (
    <div className="relative aspect-[4/3] w-[148px] overflow-hidden rounded-xl border-2 border-[#ffd43a] bg-black shadow-lg sm:w-[172px]">
      <video
        ref={ref}
        autoPlay
        playsInline
        muted={tile.muted}
        className="h-full w-full object-cover"
      />
      <span className="absolute bottom-1.5 left-2 rounded-md bg-[#ffd43a] px-2 py-0.5 text-[11px] font-bold text-[#111]">
        {tile.name}
      </span>
    </div>
  );
}

export function VirtualOfficeView({
  currentUser,
  accentColor,
  isActive = true,
  onUnreadChange,
  onNotify,
}: VirtualOfficeViewProps) {
  const isActiveRef = useRef(isActive);
  isActiveRef.current = isActive;
  const onNotifyRef = useRef(onNotify);
  onNotifyRef.current = onNotify;
  const spawn = useMemo(() => resolveDeskForUser(currentUser), [currentUser]);
  const myId = currentUser.id;
  const realtimeEnabled = isSupabaseConfigured() && !currentUser.isDemo;

  // Refs for canvas loop & realtime/WebRTC state (zero 60fps React re-renders)
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const previewCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const floorCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const lobbyLogoRef = useRef<HTMLImageElement | null>(null);
  const channelRef = useRef<RealtimeChannel | null>(null);
  const subscribedRef = useRef(false);
  const presenceTimerRef = useRef<number | null>(null);

  const usersRef = useRef<Map<string, OfficeUser>>(new Map());
  const keysRef = useRef<Record<string, boolean>>({});
  const targetRef = useRef<{ x: number; y: number } | null>(null);
  const pendingMoveRef = useRef(false);
  const lastMoveSentRef = useRef(0);
  const lastPresenceSentRef = useRef(0);
  const lastClockMinRef = useRef(-1);
  const clockLabelRef = useRef("");
  const lastUiZoneRef = useRef("");
  const lastUiNearbyRef = useRef("");
  const nextRingAtRef = useRef(0);
  const nextInviteAtRef = useRef(0);

  const roomsRef = useRef<Record<"A" | "B", MeetingLiveInfo | null>>({
    A: null,
    B: null,
  });

  // WebRTC refs
  const peersRef = useRef<Map<string, PeerEntry>>(new Map());
  const localStreamRef = useRef<MediaStream | null>(null);
  const mediaRoomRef = useRef<OfficeZone | null>(null);
  const voiceNeighborsRef = useRef<Set<string>>(new Set());
  const mediaPendingRef = useRef<Set<"audio" | "video">>(new Set());
  const mediaRequestsRef = useRef<Map<"audio" | "video", symbol>>(new Map());
  const mediaErrorsRef = useRef<{ audio: string; video: string }>({
    audio: "",
    video: "",
  });
  const micMutedRef = useRef(false);
  const micReadyRef = useRef(false);

  // React UI state
  const [officeTheme, setOfficeTheme] = useState<OfficeThemeId>(() => {
    if (typeof window === "undefined") return "pixel";
    try {
      const saved = window.localStorage.getItem(THEME_STORAGE_KEY) as OfficeThemeId | null;
      if (saved && saved in OFFICE_THEME_MAP) return saved;
    } catch {
      // ignore storage errors
    }
    return "pixel";
  });
  const officeThemeRef = useRef<OfficeThemeId>(officeTheme);
  officeThemeRef.current = officeTheme;

  const handleSelectTheme = useCallback((next: OfficeThemeId) => {
    setOfficeTheme(next);
    officeThemeRef.current = next;
    try {
      window.localStorage.setItem(THEME_STORAGE_KEY, next);
    } catch {
      // ignore storage errors
    }
    if (floorCanvasRef.current) {
      const fCtx = floorCanvasRef.current.getContext("2d");
      if (fCtx) {
        fCtx.clearRect(0, 0, OFFICE_MAP_WIDTH, OFFICE_MAP_HEIGHT);
        paintThemedOfficeMap(fCtx, next, OFFICE_ZONES, PERSONAL_ROOMS, OFFICE_TEAM);
      }
    }
  }, []);

  const [rtStatus, setRtStatus] = useState<"connecting" | "connected" | "demo" | "error">(
    realtimeEnabled ? "connecting" : "demo"
  );
  const [rtReconnectNonce, setRtReconnectNonce] = useState(0);
  const [mtError, setMtError] = useState<string | null>(null);
  const ringTimerRef = useRef<number | null>(null);
  const [zoneName, setZoneName] = useState("—");
  const [nearbyNames, setNearbyNames] = useState<string[]>([]);
  const [onlineUsers, setOnlineUsers] = useState<OfficeUser[]>([]);
  const [myStatus, setMyStatus] = useState<OfficeStatus>("available");
  const [ringCooldownActive, setRingCooldownActive] = useState(false);

  const [chatTab, setChatTab] = useState<"public" | "private">("public");
  const [chatScope, setChatScope] = useState<"all" | "zone">("all");
  const [chatDraft, setChatDraft] = useState("");
  const [publicMessages, setPublicMessages] = useState<ChatItem[]>([]);
  const [privateDraft, setPrivateDraft] = useState("");
  const [privateMessages, setPrivateMessages] = useState<PrivateChatItem[]>([]);
  const [privateRecipients, setPrivateRecipients] = useState<string[]>([]);
  const [unreadPublic, setUnreadPublic] = useState(0);
  const [unreadPrivate, setUnreadPrivate] = useState(0);
  const [typingMap, setTypingMap] = useState<
    Record<string, { name: string; tab: "public" | "private"; until: number }>
  >({});
  const lastTypingSentRef = useRef(0);
  const [browserNotifPerm, setBrowserNotifPerm] = useState<
    NotificationPermission | "unsupported"
  >(() =>
    typeof window !== "undefined" && "Notification" in window
      ? Notification.permission
      : "unsupported"
  );
  const chatTabRef = useRef(chatTab);
  chatTabRef.current = chatTab;
  const logEndRef = useRef<HTMLDivElement | null>(null);
  const privateEndRef = useRef<HTMLDivElement | null>(null);

  // Meeting room projector UI
  const [activeMeeting, setActiveMeeting] = useState<MeetingRoomState | null>(null);
  const [mtClient, setMtClient] = useState("");
  const [mtZoom, setMtZoom] = useState("");
  const lastMeetingKeyRef = useRef("");

  // Media UI state
  const [inMediaRoom, setInMediaRoom] = useState(false);
  const [micActive, setMicActive] = useState(false);
  const [micReadyUi, setMicReadyUi] = useState(false);
  const [micMutedUi, setMicMutedUi] = useState(false);
  const [camActive, setCamActive] = useState(false);
  const [mediaBusy, setMediaBusy] = useState<{ audio: boolean; video: boolean }>({
    audio: false,
    video: false,
  });
  const [mediaHint, setMediaHint] = useState("เข้าห้องเพื่อเปิดไมค์และกล้อง");
  const [audioBlocked, setAudioBlocked] = useState(false);
  const [videoTiles, setVideoTiles] = useState<VideoTile[]>([]);

  // Customizer modal
  const [dressOpen, setDressOpen] = useState(false);
  const [draftLook, setDraftLook] = useState<AvatarLook>(() => loadStoredLook());
  const dressOpenRef = useRef(false);
  const draftLookRef = useRef<AvatarLook>(draftLook);
  dressOpenRef.current = dressOpen;
  draftLookRef.current = draftLook;

  // Coffee corner arcade modal + live battle invites
  type GameInvitePacket = Extract<ArcadePacket, { type: "lobby-invite" }>;
  const [activeMiniGame, setActiveMiniGame] = useState<ArcadeTabId | null>(null);
  const [activeGameInvite, setActiveGameInvite] = useState<GameInvitePacket | null>(null);
  const [incomingGameInvite, setIncomingGameInvite] = useState<GameInvitePacket | null>(null);
  const gameListenerRef = useRef<((pkt: ArcadePacket) => void) | null>(null);
  const miniGameOpenRef = useRef(false);
  miniGameOpenRef.current = activeMiniGame !== null;

  const registerGameListener = useCallback(
    (fn: ((pkt: ArcadePacket) => void) | null) => {
      gameListenerRef.current = fn;
    },
    []
  );

  // Attendance state
  const [attendance, setAttendance] = useState<AttendanceSnapshot | null>(null);
  const [clockMode, setClockMode] = useState<WorkMode>("office");
  const [clockNote, setClockNote] = useState("");
  const [busyClock, setBusyClock] = useState(false);
  const [clockMsg, setClockMsg] = useState<string | null>(null);
  const [workLogOpen, setWorkLogOpen] = useState(false);
  const workLogOpenRef = useRef(false);
  workLogOpenRef.current = workLogOpen;
  const myModeRef = useRef<WorkMode | null>(null);

  // Mobile pane toggle
  const [mobilePane, setMobilePane] = useState<"map" | "chat" | "team" | "me">("map");
  const mobilePaneRef = useRef(mobilePane);
  mobilePaneRef.current = mobilePane;
  const micActiveRef = useRef(false);
  micActiveRef.current = micActive;

  const appendSys = useCallback((text: string) => {
    setPublicMessages((prev) => [
      ...prev.slice(-119),
      { id: `${Date.now()}-${Math.random()}`, kind: "sys", text, t: Date.now() },
    ]);
  }, []);

  const syncOnlineList = useCallback(() => {
    setOnlineUsers(Array.from(usersRef.current.values()));
  }, []);

  // Keep meeting panel synced
  const refreshMeetingUi = useCallback((me: OfficeUser | undefined) => {
    const z = me ? zoneAt(me.x, me.y) : null;
    const roomId = z?.meeting;
    if (!roomId) {
      if (lastMeetingKeyRef.current !== "") {
        lastMeetingKeyRef.current = "";
        setActiveMeeting(null);
      }
      return;
    }
    const live = roomsRef.current[roomId];
    const expired = live && live.end < Date.now();
    if (expired) roomsRef.current[roomId] = null;
    const currentLive = expired ? null : live;
    const key = `${roomId}|${currentLive?.client ?? ""}|${currentLive?.zoom ?? ""}|${currentLive?.end ?? 0}`;
    if (key !== lastMeetingKeyRef.current) {
      lastMeetingKeyRef.current = key;
      setActiveMeeting({
        id: roomId,
        name: `Meeting ${roomId}`,
        live: currentLive,
      });
    }
  }, []);

  // Scroll chat logs
  useEffect(() => {
    logEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [publicMessages]);
  useEffect(() => {
    privateEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [privateMessages]);

  // Helper: broadcast message safely (only over active WS subscription — never HTTP fallback)
  const broadcastEvent = useCallback((event: string, payload: Record<string, unknown>) => {
    const ch = channelRef.current;
    if (!ch || !subscribedRef.current) return;
    void ch.send({ type: "broadcast", event, payload });
  }, []);

  const sendArcadePacket = useCallback(
    (pkt: ArcadePacket) => {
      broadcastEvent("game", pkt as unknown as Record<string, unknown>);
    },
    [broadcastEvent]
  );

  // Helper: track low-frequency Presence state (join, status, look, mode only — never on walking!)
  const trackPresence = useCallback(
    (force = false) => {
      const ch = channelRef.current;
      const me = usersRef.current.get(myId);
      if (!ch || !me || !subscribedRef.current) return;
      const now = performance.now();
      const wait = PRESENCE_MIN_GAP_MS - (now - lastPresenceSentRef.current);
      if (wait > 0 && lastPresenceSentRef.current > 0) {
        if (force && presenceTimerRef.current === null) {
          presenceTimerRef.current = window.setTimeout(() => {
            presenceTimerRef.current = null;
            trackPresence(true);
          }, wait);
        }
        return;
      }
      if (presenceTimerRef.current !== null) {
        window.clearTimeout(presenceTimerRef.current);
        presenceTimerRef.current = null;
      }
      lastPresenceSentRef.current = now;
      const payload: PresencePayload = {
        userId: me.id,
        name: me.name,
        role: me.role,
        x: Math.round(me.x),
        y: Math.round(me.y),
        face: me.face,
        status: me.status,
        mode: me.mode,
        look: me.look,
      };
      void ch.track(payload);
    },
    [myId]
  );

  // ================= WebRTC Proximity Media =================
  const updateListenBtn = useCallback(() => {
    setAudioBlocked(
      Array.from(peersRef.current.values()).some((peer) => peer.audioBlocked)
    );
  }, []);

  const syncLocalVideoTile = useCallback(() => {
    const stream = localStreamRef.current;
    const hasVideo = Boolean(stream && stream.getVideoTracks().length > 0);
    setVideoTiles((prev) => {
      const withoutMe = prev.filter((t) => t.id !== "me");
      if (!hasVideo || !stream) return withoutMe;
      return [{ id: "me", name: "คุณ", stream, muted: true }, ...withoutMe];
    });
  }, []);

  const updateMediaUi = useCallback(() => {
    const room = mediaRoomRef.current;
    const stream = localStreamRef.current;
    const hasAudio = Boolean(stream?.getAudioTracks().length);
    const hasVideo = Boolean(stream?.getVideoTracks().length);
    setInMediaRoom(Boolean(room));
    setMicActive(hasAudio);
    setMicReadyUi(micReadyRef.current);
    setMicMutedUi(micMutedRef.current);
    setCamActive(hasVideo);
    setMediaBusy({
      audio: mediaPendingRef.current.has("audio"),
      video: mediaPendingRef.current.has("video"),
    });
    const err = room
      ? mediaErrorsRef.current.audio || mediaErrorsRef.current.video
      : "";
    setMediaHint(
      err ||
        (!room
          ? "เข้าห้องเพื่อเปิดไมค์และกล้อง"
          : micMutedRef.current
          ? "ไมค์ปิดอยู่ กดเปิดไมค์เพื่อคุย"
          : voiceNeighborsRef.current.size > 0
          ? "อยู่ใกล้เพื่อนในห้องเดียวกัน"
          : "เสียงจะส่งเมื่ออยู่ใกล้เพื่อนในห้องเดียวกัน")
    );
    syncLocalVideoTile();
  }, [syncLocalVideoTile]);

  const inSameMediaRoom = useCallback((user?: OfficeUser | null) => {
    return Boolean(
      mediaRoomRef.current &&
        user &&
        roomAt(user.x, user.y) === mediaRoomRef.current
    );
  }, []);

  const closePeer = useCallback(
    (peerId: string) => {
      const peer = peersRef.current.get(peerId);
      if (!peer) return;
      peersRef.current.delete(peerId);
      peer.audio.pause();
      peer.audio.srcObject = null;
      peer.pc.close();
      setVideoTiles((prev) => prev.filter((t) => t.id !== peerId));
      updateListenBtn();
    },
    [updateListenBtn]
  );

  const publishTrack = useCallback(
    (kind: "audio" | "video", track: MediaStreamTrack | null) => {
      for (const [id, peer] of peersRef.current) {
        const outgoing =
          kind === "audio" && !voiceNeighborsRef.current.has(id) ? null : track;
        const tx = peer.pc
          .getTransceivers()
          .find((item) => item.receiver.track.kind === kind);
        tx?.sender.replaceTrack(outgoing).catch(() => {
          if (peersRef.current.get(id) === peer) closePeer(id);
        });
      }
    },
    [closePeer]
  );

  const stopLocalTrack = useCallback(
    (track: MediaStreamTrack) => {
      track.stop();
      localStreamRef.current?.removeTrack(track);
      if (track.kind === "audio" || track.kind === "video") {
        publishTrack(track.kind, null);
      }
    },
    [publishTrack]
  );

  const syncPeerAudio = useCallback(
    (id: string, peer: PeerEntry) => {
      const src = peer.audio.srcObject;
      const track = src instanceof MediaStream ? src.getAudioTracks()[0] : null;
      if (!track) return;
      track.enabled = voiceNeighborsRef.current.has(id);
      if (!track.enabled) {
        peer.audio.pause();
        peer.audioBlocked = false;
        updateListenBtn();
      } else if (peer.audio.paused) {
        peer.audio
          .play()
          .then(() => {
            peer.audioBlocked = false;
            updateListenBtn();
          })
          .catch((error: { name?: string }) => {
            if (
              error?.name === "NotAllowedError" &&
              peersRef.current.get(id) === peer &&
              voiceNeighborsRef.current.has(id)
            ) {
              peer.audioBlocked = true;
              updateListenBtn();
            }
          });
      }
    },
    [updateListenBtn]
  );

  const startMediaRef = useRef<(kind: "audio" | "video") => Promise<void>>(
    async () => {}
  );

  const syncVoice = useCallback(() => {
    const me = usersRef.current.get(myId);
    const nearby =
      mediaRoomRef.current && me && !ABSENT_STATUSES.has(me.status)
        ? Array.from(usersRef.current.values()).filter(
            (u) =>
              u.id !== myId &&
              !ABSENT_STATUSES.has(u.status) &&
              inSameMediaRoom(u) &&
              Math.hypot(u.x - me.x, u.y - me.y) <= VOICE_DISTANCE
          )
        : [];
    const changed =
      nearby.length !== voiceNeighborsRef.current.size ||
      nearby.some((u) => !voiceNeighborsRef.current.has(u.id));

    if (changed) {
      voiceNeighborsRef.current = new Set(nearby.map((u) => u.id));
      const track = localStreamRef.current?.getAudioTracks()[0];
      if (voiceNeighborsRef.current.size > 0) {
        if (track) publishTrack("audio", track);
      } else {
        mediaRequestsRef.current.delete("audio");
        if (track) stopLocalTrack(track);
      }
      for (const [id, peer] of peersRef.current) syncPeerAudio(id, peer);
      updateMediaUi();
    }
    if (
      voiceNeighborsRef.current.size > 0 &&
      !micMutedRef.current &&
      !(localStreamRef.current?.getAudioTracks().length ?? 0)
    ) {
      void startMediaRef.current("audio");
    }
  }, [inSameMediaRoom, myId, publishTrack, stopLocalTrack, syncPeerAudio, updateMediaUi]);

  const startMedia = useCallback(
    async (kind: "audio" | "video") => {
      if (mediaPendingRef.current.has(kind)) return;
      if (!localStreamRef.current) localStreamRef.current = new MediaStream();
      const request = Symbol(kind);
      mediaRequestsRef.current.set(kind, request);
      mediaPendingRef.current.add(kind);
      mediaErrorsRef.current[kind] = "";
      updateMediaUi();
      const label = kind === "video" ? "กล้อง" : "ไมค์";
      try {
        if (!navigator.mediaDevices?.getUserMedia) {
          throw new DOMException("", "NotSupportedError");
        }
        const stream = await navigator.mediaDevices.getUserMedia(
          kind === "video" ? { video: { width: 320, height: 240 } } : { audio: true }
        );
        if (mediaRequestsRef.current.get(kind) !== request) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        const [track] = stream.getTracks();
        if (!track) return;
        if (kind === "audio") {
          micReadyRef.current = true;
          if (voiceNeighborsRef.current.size === 0) {
            track.stop();
            return;
          }
        }
        localStreamRef.current.addTrack(track);
        track.onended = () => {
          if (kind === "audio") micMutedRef.current = true;
          stopLocalTrack(track);
          updateMediaUi();
        };
        publishTrack(kind, track);
      } catch (err) {
        if (mediaRequestsRef.current.get(kind) === request) {
          if (kind === "audio") {
            micMutedRef.current = true;
            micReadyRef.current = false;
          }
          const name = err instanceof DOMException ? err.name : "";
          const guidance: Record<string, string> = {
            NotAllowedError: `อนุญาต${label}ในเบราว์เซอร์ แล้วกดลองอีกครั้ง`,
            NotFoundError: `ไม่พบ${label}บนอุปกรณ์นี้`,
            NotReadableError: `${label}ถูกใช้งานโดยแอปอื่น`,
            NotSupportedError: "เปิดผ่าน Chrome หรือ Safari เพื่อใช้ไมค์/กล้อง",
          };
          mediaErrorsRef.current[kind] =
            guidance[name] || `เปิด${label}ไม่ได้ ลองอีกครั้ง`;
          appendSys(mediaErrorsRef.current[kind]);
        }
      } finally {
        mediaPendingRef.current.delete(kind);
        mediaRequestsRef.current.delete(kind);
        updateMediaUi();
        if (kind === "audio") syncVoice();
      }
    },
    [appendSys, publishTrack, stopLocalTrack, syncVoice, updateMediaUi]
  );
  startMediaRef.current = startMedia;

  const toggleMedia = useCallback(
    (kind: "audio" | "video") => {
      if (!mediaRoomRef.current || mediaPendingRef.current.has(kind)) return;
      const active = localStreamRef.current
        ?.getTracks()
        .find((t) => t.kind === kind);
      const turnOff =
        Boolean(active) ||
        (kind === "audio" && micReadyRef.current && !micMutedRef.current);
      if (kind === "audio") micMutedRef.current = turnOff;
      if (turnOff) {
        if (active) stopLocalTrack(active);
        updateMediaUi();
        return;
      }
      void startMedia(kind);
    },
    [startMedia, stopLocalTrack, updateMediaUi]
  );

  const syncMediaRoom = useCallback(() => {
    const me = usersRef.current.get(myId);
    const nextRoom = isActiveRef.current && me ? roomAt(me.x, me.y) ?? null : null;
    if (nextRoom !== mediaRoomRef.current) {
      mediaRoomRef.current = nextRoom;
      mediaRequestsRef.current.clear();
      localStreamRef.current?.getTracks().forEach(stopLocalTrack);
      mediaErrorsRef.current.video = "";
      updateMediaUi();
    }
    for (const [id, peer] of peersRef.current) {
      if (!inSameMediaRoom(usersRef.current.get(id)) || peer.room !== mediaRoomRef.current) {
        closePeer(id);
      }
    }
    syncVoice();
  }, [closePeer, inSameMediaRoom, myId, stopLocalTrack, syncVoice, updateMediaUi]);

  const makePeer = useCallback(
    (peerId: string): PeerEntry => {
      const pc = new RTCPeerConnection(ICE_CONFIG);
      const peer: PeerEntry = {
        pc,
        room: mediaRoomRef.current!,
        signals: Promise.resolve(),
        localIce: [],
        pendingIce: [],
        sentDescription: false,
        audio: new Audio(),
        audioBlocked: false,
      };
      pc.onicecandidate = (e) => {
        if (!e.candidate || peersRef.current.get(peerId) !== peer) return;
        if (peer.sentDescription) {
          broadcastEvent("signal", {
            from: myId,
            to: peerId,
            data: { ice: e.candidate.toJSON() },
          });
        } else {
          peer.localIce.push(e.candidate.toJSON());
        }
      };
      pc.ontrack = (e) => {
        if (peersRef.current.get(peerId) !== peer) return;
        const stream = new MediaStream([e.track]);
        if (e.track.kind === "audio") {
          peer.audio.srcObject = stream;
          e.track.onunmute = () => syncPeerAudio(peerId, peer);
          syncPeerAudio(peerId, peer);
          return;
        }
        const addRemoteTile = () => {
          if (peersRef.current.get(peerId) !== peer) return;
          const label = usersRef.current.get(peerId)?.name || "…";
          setVideoTiles((prev) => [
            ...prev.filter((t) => t.id !== peerId),
            { id: peerId, name: label, stream, muted: true },
          ]);
        };
        e.track.onunmute = addRemoteTile;
        e.track.onmute = () => {
          if (peersRef.current.get(peerId) === peer) {
            setVideoTiles((prev) => prev.filter((t) => t.id !== peerId));
          }
        };
        if (!e.track.muted) addRemoteTile();
      };
      pc.onconnectionstatechange = () => {
        if (pc.connectionState === "failed" && peersRef.current.get(peerId) === peer) {
          closePeer(peerId);
        }
      };
      peersRef.current.set(peerId, peer);
      return peer;
    },
    [broadcastEvent, closePeer, myId, syncPeerAudio]
  );

  const sendDescription = useCallback(
    (peerId: string, peer: PeerEntry) => {
      if (peersRef.current.get(peerId) !== peer || !peer.pc.localDescription) return;
      broadcastEvent("signal", {
        from: myId,
        to: peerId,
        data: { sdp: peer.pc.localDescription.toJSON() },
      });
      peer.sentDescription = true;
      for (const ice of peer.localIce) {
        broadcastEvent("signal", { from: myId, to: peerId, data: { ice } });
      }
      peer.localIce.length = 0;
    },
    [broadcastEvent, myId]
  );

  const attachLocalTracks = useCallback(async (peerId: string, peer: PeerEntry) => {
    await Promise.all(
      peer.pc.getTransceivers().map((tx) => {
        tx.direction = "sendrecv";
        const kind = tx.receiver.track.kind;
        const track =
          kind === "audio" && !voiceNeighborsRef.current.has(peerId)
            ? null
            : localStreamRef.current?.getTracks().find((t) => t.kind === kind) ??
              null;
        return tx.sender.replaceTrack(track);
      })
    );
  }, []);

  const openPeer = useCallback(
    async (peerId: string) => {
      if (!mediaRoomRef.current) return;
      const peer = makePeer(peerId);
      try {
        peer.pc.addTransceiver("video");
        peer.pc.addTransceiver("audio");
        await attachLocalTracks(peerId, peer);
        await peer.pc.setLocalDescription(await peer.pc.createOffer());
        sendDescription(peerId, peer);
      } catch {
        if (peersRef.current.get(peerId) === peer) closePeer(peerId);
      }
    },
    [attachLocalTracks, closePeer, makePeer, sendDescription]
  );

  const onSignal = useCallback(
    (
      from: string,
      data: { sdp?: RTCSessionDescriptionInit; ice?: RTCIceCandidateInit }
    ) => {
      if (!isActiveRef.current || !data || !mediaRoomRef.current) return;
      // Allow incoming offer even if remote move packet hasn't arrived yet (prevents caller deadlock)
      const remoteUser = usersRef.current.get(from);
      if (data.sdp?.type !== "offer" && !inSameMediaRoom(remoteUser)) return;
      let peer = peersRef.current.get(from);
      if (!peer && data.sdp?.type === "offer") peer = makePeer(from);
      if (!peer) return;
      const activePeer = peer;
      activePeer.signals = activePeer.signals
        .then(async () => {
          if (peersRef.current.get(from) !== activePeer) return;
          if (data.sdp) {
            await activePeer.pc.setRemoteDescription(data.sdp);
            // Flush any ICE candidates that arrived before remoteDescription
            for (const queued of activePeer.pendingIce.splice(0)) {
              await activePeer.pc.addIceCandidate(queued);
            }
            if (data.sdp.type === "offer") {
              await attachLocalTracks(from, activePeer);
              await activePeer.pc.setLocalDescription(
                await activePeer.pc.createAnswer()
              );
              sendDescription(from, activePeer);
            }
          } else if (data.ice) {
            if (activePeer.pc.remoteDescription) {
              await activePeer.pc.addIceCandidate(data.ice);
            } else if (activePeer.pendingIce.length < 32) {
              activePeer.pendingIce.push(data.ice);
            }
          }
        })
        .catch(() => {
          if (peersRef.current.get(from) === activePeer) closePeer(from);
        });
    },
    [attachLocalTracks, closePeer, inSameMediaRoom, makePeer, sendDescription]
  );

  // ================= Attendance API =================
  const loadAttendance = useCallback(async () => {
    try {
      const res = await fetch("/api/attendance?scope=team", { cache: "no-store" });
      if (!res.ok) return;
      const data = (await res.json()) as AttendanceSnapshot;
      setAttendance(data);
      const nextMode = data.myOpenSession?.mode ?? null;
      myModeRef.current = nextMode;
      const me = usersRef.current.get(myId);
      if (me && me.mode !== nextMode) {
        me.mode = nextMode;
        syncOnlineList();
        trackPresence(true);
      }
    } catch {
      // Ignore transient network errors
    }
  }, [myId, syncOnlineList, trackPresence]);

  useEffect(() => {
    void loadAttendance();
  }, [loadAttendance]);

  // Pause WebRTC & keyboard when tab is hidden, refresh attendance/media when active
  useEffect(() => {
    if (!isActive) {
      keysRef.current = {};
      targetRef.current = null;
      syncMediaRoom();
    } else {
      setUnreadPublic(0);
      if (chatTabRef.current === "private") setUnreadPrivate(0);
      syncMediaRoom();
      void loadAttendance();
    }
  }, [isActive, loadAttendance, syncMediaRoom]);

  // Report total unread count to parent sidebar badge
  useEffect(() => {
    onUnreadChange?.(unreadPublic + unreadPrivate);
  }, [onUnreadChange, unreadPrivate, unreadPublic]);

  // Expire stale typing indicators (gated on boolean so interval isn't recreated per keystroke)
  const hasTypers = Object.keys(typingMap).length > 0;
  useEffect(() => {
    if (!hasTypers) return;
    const id = window.setInterval(() => {
      const now = Date.now();
      setTypingMap((prev) => {
        let changed = false;
        const next: typeof prev = {};
        for (const [k, v] of Object.entries(prev)) {
          if (v.until > now) next[k] = v;
          else changed = true;
        }
        return changed ? next : prev;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [hasTypers]);

  const fireNotification = useCallback(
    (notice: OfficeNotification, showToast: boolean) => {
      playNotifyChime(notice.kind);
      if (showToast) {
        onNotifyRef.current?.(notice);
      }
      if (
        typeof window !== "undefined" &&
        "Notification" in window &&
        document.hidden &&
        Notification.permission === "granted"
      ) {
        try {
          new Notification(notice.title, {
            body: notice.body,
            icon: "/virtual-office/bjk-logo.png",
          });
        } catch {
          // Ignore browser notification errors
        }
      }
    },
    []
  );

  async function handleClockAction(action: "clock_in" | "clock_out") {
    if (busyClock) return;
    setBusyClock(true);
    setClockMsg(null);
    try {
      const res = await fetch("/api/attendance", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(
          action === "clock_in"
            ? { action, mode: clockMode, note: clockNote.trim() }
            : { action, note: clockNote.trim() }
        ),
      });
      const json = (await res.json()) as {
        ok?: boolean;
        alreadyOpen?: boolean;
        session?: WorkSessionRecord;
        error?: string;
      };
      if (!res.ok) throw new Error(json.error || "บันทึกเวลาไม่สำเร็จ");
      setClockNote("");
      setClockMsg(
        action === "clock_in"
          ? json.alreadyOpen
            ? "มีรายการเข้างานเปิดอยู่แล้ว"
            : `ลงเวลาเข้า (${clockMode === "wfh" ? "WFH" : "Office"}) แล้ว`
          : "ลงเวลาออกเรียบร้อย"
      );
      await loadAttendance();
    } catch (err) {
      setClockMsg(err instanceof Error ? err.message : "บันทึกเวลาไม่สำเร็จ");
    } finally {
      setBusyClock(false);
    }
  }

  // ================= Initialize local player + Supabase Realtime =================
  useEffect(() => {
    const initialLook = loadStoredLook();
    const meUser: OfficeUser = {
      id: myId,
      name: spawn.displayName,
      role: spawn.role,
      x: spawn.x,
      y: spawn.y,
      face: 1,
      status: "available",
      mode: myModeRef.current,
      look: initialLook,
    };
    usersRef.current.clear();
    usersRef.current.set(myId, meUser);
    syncOnlineList();
    appendSys(`ยินดีต้อนรับสู่ BUNJONGKID Office, ${meUser.name} 👋`);

    if (!realtimeEnabled) {
      setRtStatus("demo");
      return () => {
        for (const id of Array.from(peersRef.current.keys())) closePeer(id);
        localStreamRef.current?.getTracks().forEach((t) => t.stop());
      };
    }

    let cancelled = false;
    const supabase = createSupabaseBrowserClient();
    const channel = supabase.channel(CHANNEL_TOPIC, {
      config: {
        presence: { key: myId },
        broadcast: { self: false },
        private: true,
      },
    });
    channelRef.current = channel;

    channel
      .on("presence", { event: "sync" }, () => {
        const state = channel.presenceState<PresencePayload>();
        const activeIds = new Set<string>([myId]);
        for (const [key, metas] of Object.entries(state)) {
          const latest = metas[metas.length - 1];
          if (!latest || key === myId) continue;
          activeIds.add(key);
          const existing = usersRef.current.get(key);
          if (existing) {
            existing.name = cleanText(latest.name, 24) || existing.name;
            existing.role = cleanText(latest.role, 24) || existing.role;
            existing.status = STATUS_INFO[latest.status] ? latest.status : "available";
            existing.mode = latest.mode === "wfh" || latest.mode === "office" ? latest.mode : null;
            existing.look = cleanLook(latest.look);
            if (!existing.movedAt || performance.now() - existing.movedAt > 3000) {
              existing.x = Math.max(18, Math.min(OFFICE_MAP_WIDTH - 18, Number(latest.x) || 520));
              existing.y = Math.max(30, Math.min(OFFICE_MAP_HEIGHT - 10, Number(latest.y) || 685));
            }
          } else {
            const added: OfficeUser = {
              id: key,
              name: cleanText(latest.name, 24) || "TEAM",
              role: cleanText(latest.role, 24) || "",
              x: Math.max(18, Math.min(OFFICE_MAP_WIDTH - 18, Number(latest.x) || 520)),
              y: Math.max(30, Math.min(OFFICE_MAP_HEIGHT - 10, Number(latest.y) || 685)),
              face: latest.face === -1 ? -1 : 1,
              status: STATUS_INFO[latest.status] ? latest.status : "available",
              mode: latest.mode === "wfh" || latest.mode === "office" ? latest.mode : null,
              look: cleanLook(latest.look),
            };
            usersRef.current.set(key, added);
            appendSys(`${added.name} เข้ามาแล้ว`);
          }
        }
        for (const id of Array.from(usersRef.current.keys())) {
          if (!activeIds.has(id)) {
            const left = usersRef.current.get(id);
            closePeer(id);
            usersRef.current.delete(id);
            if (left) appendSys(`${left.name} ออกไปแล้ว`);
          }
        }
        syncMediaRoom();
        syncOnlineList();
        setPrivateRecipients((prev) => prev.filter((id) => activeIds.has(id) && id !== myId));
      })
      .on("broadcast", { event: "move" }, ({ payload }) => {
        const p = payload as { id?: string; x?: number; y?: number };
        if (!p?.id || p.id === myId) return;
        const u = usersRef.current.get(p.id);
        if (!u) return;
        const nx = Math.max(18, Math.min(OFFICE_MAP_WIDTH - 18, Number(p.x) || u.x));
        const ny = Math.max(30, Math.min(OFFICE_MAP_HEIGHT - 10, Number(p.y) || u.y));
        if (Math.abs(nx - u.x) > 0.5) u.face = nx > u.x ? 1 : -1;
        u.x = nx;
        u.y = ny;
        u.movedAt = performance.now();
        syncMediaRoom();
      })
      .on("broadcast", { event: "chat" }, ({ payload }) => {
        const m = payload as {
          id?: string;
          name?: string;
          scope?: "all" | "zone";
          zone?: string;
          text?: string;
          t?: number;
        };
        const text = cleanText(m?.text, 500).trim();
        if (!text) return;
        const me = usersRef.current.get(myId);
        if (m.scope === "zone" && me && zoneAt(me.x, me.y).name !== m.zone) return;
        setPublicMessages((prev) => [
          ...prev.slice(-119),
          {
            id: `${Date.now()}-${Math.random()}`,
            kind: "chat",
            name: cleanText(m.name, 24) || "TEAM",
            scope: m.scope === "zone" ? "zone" : "all",
            zone: cleanText(m.zone, 40),
            text,
            t: Number(m.t) || Date.now(),
          },
        ]);
        const sender = m.id ? usersRef.current.get(m.id) : undefined;
        if (sender) {
          sender.bubble = text;
          sender.bubbleT = Date.now();
        }
        const senderName = cleanText(m.name, 24) || "TEAM";
        if (m.id) {
          setTypingMap((prev) => {
            if (!prev[m.id!]) return prev;
            const next = { ...prev };
            delete next[m.id!];
            return next;
          });
        }
        if (!isActiveRef.current) {
          setUnreadPublic((n) => n + 1);
        }
        fireNotification(
          {
            title:
              m.scope === "zone"
                ? `${senderName} · ${cleanText(m.zone, 40)}`
                : `${senderName} (ออฟฟิศเสมือน)`,
            body: text,
            tab: "public",
            kind: "chat",
          },
          !isActiveRef.current || chatTabRef.current !== "public"
        );
      })
      .on("broadcast", { event: "private-chat" }, ({ payload }) => {
        // shortcut: client-side recipient filter on authenticated private company channel; do not send secrets here.
        const m = payload as {
          from?: string;
          name?: string;
          to?: string[];
          toNames?: string;
          text?: string;
          invite?: boolean;
          place?: string;
          t?: number;
        };
        if (!m?.from || !Array.isArray(m.to) || !m.to.includes(myId)) return;
        const senderName = cleanText(m.name, 24) || "TEAM";
        const bodyText = cleanText(m.text, 500);
        const placeText = cleanText(m.place, 40);
        setPrivateMessages((prev) => [
          ...prev.slice(-79),
          {
            id: `${Date.now()}-${Math.random()}`,
            from: m.from!,
            name: senderName,
            toNames: cleanText(m.toNames, 80),
            text: bodyText,
            invite: Boolean(m.invite),
            place: placeText,
            outgoing: false,
            t: Number(m.t) || Date.now(),
          },
        ]);
        setTypingMap((prev) => {
          if (!prev[m.from!]) return prev;
          const next = { ...prev };
          delete next[m.from!];
          return next;
        });
        if (!isActiveRef.current || chatTabRef.current !== "private") {
          setUnreadPrivate((n) => n + 1);
        }
        fireNotification(
          {
            title: m.invite
              ? `📍 ${senderName} ชวนมาหาที่ ${placeText}`
              : `💬 ข้อความส่วนตัวจาก ${senderName}`,
            body: bodyText || `ชวนมาหาที่ ${placeText}`,
            tab: "private",
            kind: m.invite ? "ring" : "chat",
          },
          !isActiveRef.current || chatTabRef.current !== "private"
        );
      })
      .on("broadcast", { event: "typing" }, ({ payload }) => {
        const m = payload as {
          id?: string;
          name?: string;
          tab?: "public" | "private";
          to?: string[];
        };
        if (!m?.id || m.id === myId) return;
        if (m.tab === "private" && (!Array.isArray(m.to) || !m.to.includes(myId))) {
          return;
        }
        setTypingMap((prev) => ({
          ...prev,
          [m.id!]: {
            name: cleanText(m.name, 24) || "TEAM",
            tab: m.tab === "private" ? "private" : "public",
            until: Date.now() + 3200,
          },
        }));
      })
      .on("broadcast", { event: "ring" }, ({ payload }) => {
        const m = payload as { from?: string; to?: string; name?: string };
        if (!m?.name) return;
        const targetName = cleanText(m.name, 24);
        setPublicMessages((prev) => [
          ...prev.slice(-119),
          {
            id: `${Date.now()}-${Math.random()}`,
            kind: "ring",
            text: `🔔 ${targetName} กำลังถูกกดกริ่งเรียก`,
            t: Date.now(),
          },
        ]);
        if (m.to === myId) {
          if (!isActiveRef.current) setUnreadPublic((n) => n + 1);
          const caller = m.from ? usersRef.current.get(m.from)?.name : null;
          fireNotification(
            {
              title: "🔔 มีคนกดกริ่งเรียกคุณ!",
              body: caller ? `${caller} กำลังเรียกคุณในออฟฟิศเสมือน` : "มีคนเรียกคุณในออฟฟิศเสมือน",
              tab: "public",
              kind: "ring",
            },
            true
          );
        }
      })
      .on("broadcast", { event: "room-set" }, ({ payload }) => {
        const m = payload as {
          room?: "A" | "B";
          client?: string;
          zoom?: string | null;
          by?: string;
          start?: number;
          end?: number;
        };
        if (m?.room !== "A" && m?.room !== "B") return;
        const client = cleanText(m.client, 60).trim();
        if (!client) return;
        roomsRef.current[m.room] = {
          client,
          zoom: m.zoom ? safeZoomUrl(m.zoom) : null,
          by: cleanText(m.by, 24),
          start: Number(m.start) || Date.now(),
          end: Number(m.end) || Date.now() + 2 * 3600e3,
        };
        lastMeetingKeyRef.current = "";
        refreshMeetingUi(usersRef.current.get(myId));
      })
      .on("broadcast", { event: "room-clear" }, ({ payload }) => {
        const m = payload as { room?: "A" | "B" };
        if (m?.room !== "A" && m?.room !== "B") return;
        roomsRef.current[m.room] = null;
        lastMeetingKeyRef.current = "";
        refreshMeetingUi(usersRef.current.get(myId));
      })
      .on("broadcast", { event: "room-sync-req" }, () => {
        const me = usersRef.current.get(myId);
        // Only reply if we've moved away from spawn, and only lowest-ID peer broadcasts room-sync
        if (me && (Math.abs(me.x - spawn.x) > 4 || Math.abs(me.y - spawn.y) > 4)) {
          broadcastEvent("move", { id: me.id, x: Math.round(me.x), y: Math.round(me.y) });
        }
        if (roomsRef.current.A || roomsRef.current.B) {
          const allIds = Array.from(usersRef.current.keys()).sort();
          if (allIds[0] === myId) {
            broadcastEvent("room-sync", {
              A: roomsRef.current.A,
              B: roomsRef.current.B,
            });
          }
        }
      })
      .on("broadcast", { event: "room-sync" }, ({ payload }) => {
        const m = payload as Partial<Record<"A" | "B", MeetingLiveInfo | null>>;
        if (m.A && !roomsRef.current.A && m.A.end > Date.now()) {
          roomsRef.current.A = {
            client: cleanText(m.A.client, 60),
            zoom: m.A.zoom ? safeZoomUrl(m.A.zoom) : null,
            by: cleanText(m.A.by, 24),
            start: Number(m.A.start) || Date.now(),
            end: Number(m.A.end) || Date.now() + 3600e3,
          };
        }
        if (m.B && !roomsRef.current.B && m.B.end > Date.now()) {
          roomsRef.current.B = {
            client: cleanText(m.B.client, 60),
            zoom: m.B.zoom ? safeZoomUrl(m.B.zoom) : null,
            by: cleanText(m.B.by, 24),
            start: Number(m.B.start) || Date.now(),
            end: Number(m.B.end) || Date.now() + 3600e3,
          };
        }
        lastMeetingKeyRef.current = "";
        refreshMeetingUi(usersRef.current.get(myId));
      })
      .on("broadcast", { event: "signal" }, ({ payload }) => {
        const m = payload as {
          from?: string;
          to?: string;
          data?: { sdp?: RTCSessionDescriptionInit; ice?: RTCIceCandidateInit };
        };
        if (!m?.from || m.to !== myId || !m.data) return;
        onSignal(m.from, m.data);
      })
      .on("broadcast", { event: "game" }, ({ payload }) => {
        const pkt = payload as ArcadePacket | null;
        if (!pkt || typeof pkt.type !== "string" || pkt.fromId === myId) return;
        gameListenerRef.current?.(pkt);
        if (pkt.type === "lobby-invite") {
          setIncomingGameInvite(pkt);
          const meta = ARCADE_GAMES.find((g) => g.id === pkt.game);
          if (!isActiveRef.current) setUnreadPublic((n) => n + 1);
          fireNotification(
            {
              title: `${meta?.icon ?? "🎮"} ${pkt.fromName} ชวนเล่น ${meta?.label ?? pkt.game}!`,
              body: "เปิดแท็บออฟฟิศเสมือนเพื่อกดเข้าร่วมห้องแข่ง",
              tab: "public",
              kind: "ring",
            },
            true
          );
        }
      });

    let reconnectTimer: number | null = null;
    const { data: authSub } = supabase.auth.onAuthStateChange((_event, session) => {
      if (session?.access_token) {
        void supabase.realtime.setAuth(session.access_token);
      }
    });

    void (async () => {
      try {
        const { data } = await supabase.auth.getSession();
        if (cancelled) return;
        if (data.session?.access_token) {
          await supabase.realtime.setAuth(data.session.access_token);
        }
        if (cancelled) return;
        channel.subscribe((status) => {
          if (cancelled) return;
          if (status === "SUBSCRIBED") {
            subscribedRef.current = true;
            setRtStatus("connected");
            trackPresence(true);
            broadcastEvent("room-sync-req", {});
          } else if (status === "CHANNEL_ERROR" || status === "TIMED_OUT" || status === "CLOSED") {
            subscribedRef.current = false;
            setRtStatus("error");
            if (reconnectTimer === null) {
              reconnectTimer = window.setTimeout(() => {
                reconnectTimer = null;
                if (!cancelled) setRtReconnectNonce((n) => n + 1);
              }, 4500);
            }
          }
        });
      } catch {
        if (!cancelled) {
          subscribedRef.current = false;
          setRtStatus("error");
        }
      }
    })();

    // Periodic peer connection attempt while inside a media room
    const peerInterval = window.setInterval(() => {
      if (!isActiveRef.current || !mediaRoomRef.current) return;
      for (const u of usersRef.current.values()) {
        if (
          u.id !== myId &&
          myId.localeCompare(u.id) < 0 &&
          !peersRef.current.has(u.id) &&
          inSameMediaRoom(u)
        ) {
          void openPeer(u.id);
        }
      }
    }, 500);

    return () => {
      cancelled = true;
      subscribedRef.current = false;
      authSub.subscription.unsubscribe();
      if (reconnectTimer !== null) {
        window.clearTimeout(reconnectTimer);
        reconnectTimer = null;
      }
      if (presenceTimerRef.current !== null) {
        window.clearTimeout(presenceTimerRef.current);
        presenceTimerRef.current = null;
      }
      if (ringTimerRef.current !== null) {
        window.clearTimeout(ringTimerRef.current);
        ringTimerRef.current = null;
      }
      window.clearInterval(peerInterval);
      for (const id of Array.from(peersRef.current.keys())) closePeer(id);
      localStreamRef.current?.getTracks().forEach((t) => t.stop());
      localStreamRef.current = null;
      void channel.untrack();
      void supabase.removeChannel(channel);
      channelRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [myId, realtimeEnabled, rtReconnectNonce, spawn.displayName, spawn.role, spawn.x, spawn.y]);

  // ================= Keyboard & Canvas 60fps Loop (runs only when tab is active) =================
  useEffect(() => {
    if (!isActive) return;

    if (!floorCanvasRef.current) {
      const floor = document.createElement("canvas");
      floor.width = OFFICE_MAP_WIDTH;
      floor.height = OFFICE_MAP_HEIGHT;
      const fCtx = floor.getContext("2d");
      if (fCtx) {
        paintThemedOfficeMap(
          fCtx,
          officeThemeRef.current,
          OFFICE_ZONES,
          PERSONAL_ROOMS,
          OFFICE_TEAM
        );
      }
      floorCanvasRef.current = floor;
    }

    if (!lobbyLogoRef.current) {
      const logo = new Image();
      logo.src = "/virtual-office/bjk-logo.png";
      lobbyLogoRef.current = logo;
    }

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        if (dressOpenRef.current) setDressOpen(false);
        if (workLogOpenRef.current) setWorkLogOpen(false);
        return;
      }
      if (miniGameOpenRef.current || dressOpenRef.current || workLogOpenRef.current) return;
      const tag = document.activeElement?.tagName ?? "";
      if (tag === "INPUT" || tag === "SELECT" || tag === "TEXTAREA") return;
      const k = e.key.toLowerCase();
      if (
        ["arrowup", "arrowdown", "arrowleft", "arrowright", "w", "a", "s", "d"].includes(
          k
        )
      ) {
        if (k.startsWith("arrow")) e.preventDefault();
        keysRef.current[k] = true;
        targetRef.current = null;
      }
    };
    const onKeyUp = (e: KeyboardEvent) => {
      keysRef.current[e.key.toLowerCase()] = false;
    };
    const onBlur = () => {
      keysRef.current = {};
    };
    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("keyup", onKeyUp);
    window.addEventListener("blur", onBlur);

    const bangkokClock = new Intl.DateTimeFormat("en-GB", {
      timeZone: "Asia/Bangkok",
      hour: "2-digit",
      minute: "2-digit",
      hourCycle: "h23",
    });

    let rafId = 0;
    const loop = (t: number) => {
      // Skip heavy 60fps canvas work when browser tab is hidden or mobile pane is off-map
      const isHiddenMap =
        document.hidden ||
        (window.innerWidth < 1024 && mobilePaneRef.current !== "map");
      if (isHiddenMap) {
        rafId = window.requestAnimationFrame(loop);
        return;
      }

      // 1. Movement step
      const me = usersRef.current.get(myId);
      const keys = keysRef.current;
      if (me) {
        let dx = (keys.arrowright || keys.d ? 1 : 0) - (keys.arrowleft || keys.a ? 1 : 0);
        let dy = (keys.arrowdown || keys.s ? 1 : 0) - (keys.arrowup || keys.w ? 1 : 0);
        if (targetRef.current && !dx && !dy) {
          const tx = targetRef.current.x - me.x;
          const ty = targetRef.current.y - me.y;
          const d = Math.hypot(tx, ty);
          if (d < WALK_SPEED) {
            targetRef.current = null;
          } else {
            dx = tx / d;
            dy = ty / d;
          }
        }
        if (dx || dy) {
          const prevZone = zoneAt(me.x, me.y);
          const len = Math.hypot(dx, dy);
          if (Math.abs(dx) > 0.2) me.face = dx > 0 ? 1 : -1;
          me.x = Math.max(18, Math.min(OFFICE_MAP_WIDTH - 18, me.x + (dx / len) * WALK_SPEED));
          me.y = Math.max(30, Math.min(OFFICE_MAP_HEIGHT - 10, me.y + (dy / len) * WALK_SPEED));
          me.movedAt = performance.now();
          pendingMoveRef.current = true;
          const nextZone = zoneAt(me.x, me.y);
          const changedZone = prevZone !== nextZone;
          if (changedZone || performance.now() - lastMoveSentRef.current > MOVE_BROADCAST_MS) {
            broadcastEvent("move", { id: me.id, x: Math.round(me.x), y: Math.round(me.y) });
            lastMoveSentRef.current = performance.now();
            pendingMoveRef.current = false;
          }
          if (changedZone) {
            syncMediaRoom();
          } else if (mediaRoomRef.current) {
            syncVoice();
          }
        } else if (pendingMoveRef.current && performance.now() - lastMoveSentRef.current > 60) {
          broadcastEvent("move", { id: me.id, x: Math.round(me.x), y: Math.round(me.y) });
          lastMoveSentRef.current = performance.now();
          pendingMoveRef.current = false;
          // Persist final resting coordinates to Presence (rate-limited >= 3.5s) for late joiners
          trackPresence(false);
        }
      }

      // 2. Render main office canvas
      const cv = canvasRef.current;
      const ctx = cv?.getContext("2d");
      if (cv && ctx && floorCanvasRef.current) {
        const themeId = officeThemeRef.current;
        const themeMeta = OFFICE_THEME_MAP[themeId];
        ctx.drawImage(floorCanvasRef.current, 0, 0);

        for (const z of OFFICE_ZONES) {
          ctx.font = `700 13px ${OFFICE_FONT}`;
          const w = ctx.measureText(z.name).width + 18;
          drawRoundedRect(ctx, z.x + 11, z.y + 15, w, 20, 4, themeMeta.zoneBg);
          ctx.fillStyle = themeMeta.zoneText;
          ctx.fillText(z.name, z.x + 20, z.y + 29);
        }

        const onlineNames = new Set(
          Array.from(usersRef.current.values()).map((u) => u.name.toUpperCase())
        );
        for (const { name, desk: [dx, dy] } of OFFICE_TEAM) {
          const occupied = onlineNames.has(name.toUpperCase());
          ctx.font = `700 11px ${OFFICE_FONT}`;
          ctx.textAlign = "center";
          const w = Math.ceil(ctx.measureText(name).width) + 12;
          ctx.fillStyle = occupied ? themeMeta.deskTagOnlineBg : themeMeta.deskTagBg;
          ctx.fillRect(dx + 40 - w / 2, dy - 13, w, 14);
          ctx.fillStyle = occupied ? themeMeta.deskTagOnlineText : themeMeta.deskTagText;
          ctx.fillText(name, dx + 40, dy - 2);
          if (occupied) {
            ctx.fillStyle = "#e2ecad";
            ctx.fillRect(dx + 32, dy + 9, 13, 2);
          }
        }
        ctx.textAlign = "left";

        if (mediaRoomRef.current && PERSONAL_ROOMS.includes(mediaRoomRef.current)) {
          const { x, y, w, h } = mediaRoomRef.current;
          ctx.fillStyle = "#f7e5b2";
          ctx.fillRect(x + 2, y + 2, w - 4, 3);
          ctx.fillRect(x + 2, y + 2, 3, h - 4);
          ctx.fillRect(x + w - 5, y + 2, 3, h - 4);
        }

        const drawProjector = (
          id: "A" | "B",
          x: number,
          y: number,
          w: number,
          h: number,
          px: number,
          py: number
        ) => {
          const liveRaw = roomsRef.current[id];
          const live = liveRaw && liveRaw.end > Date.now() ? liveRaw : null;
          if (live) {
            ctx.fillStyle = `rgba(255,240,170,${0.1 + Math.sin(t / 500) * 0.03})`;
            ctx.beginPath();
            ctx.moveTo(px - 4, py);
            ctx.lineTo(x + 8, y + h);
            ctx.lineTo(x + w - 8, y + h);
            ctx.lineTo(px + 4, py);
            ctx.fill();
          }
          drawRoundedRect(ctx, x - 4, y - 4, w + 8, h + 8, 2, "#29282b");
          drawRoundedRect(ctx, x, y, w, h, 2, live ? "#ffefd2" : "#30302f");
          ctx.textAlign = "center";
          if (live) {
            drawCircle(ctx, x + 12, y + 11, 4, Math.sin(t / 300) > 0 ? "#ff3b3b" : "#a00");
            ctx.font = `700 9px ${OFFICE_FONT}`;
            ctx.fillStyle = "#c00";
            ctx.fillText("LIVE", x + 31, y + 14);
            ctx.fillStyle = "#666";
            const range = `${bangkokClock.format(live.start)}–${bangkokClock.format(live.end)}`;
            ctx.fillText(range, x + w - 34, y + 14);
            ctx.font = `800 16px ${OFFICE_FONT}`;
            ctx.fillStyle = "#111";
            ctx.fillText(fitCanvasText(ctx, live.client, w - 14), x + w / 2, y + 37);
            if (live.zoom) {
              ctx.font = `700 8px ${OFFICE_FONT}`;
              ctx.fillStyle = "#2d8cff";
              ctx.fillText("ZOOM", x + w / 2, y + h - 3);
            }
          } else {
            ctx.font = `700 11px ${OFFICE_FONT}`;
            ctx.fillStyle = "#d6e7aa";
            ctx.fillText("ห้องว่าง", x + w / 2, y + 20);
            ctx.font = `10px ${OFFICE_FONT}`;
            ctx.fillStyle = "#9a968c";
            ctx.fillText("กดเข้าห้องเพื่อขึ้นจอ", x + w / 2, y + 37);
          }
          ctx.textAlign = "left";
        };
        drawProjector("A", 700, 28, 156, 48, 730, 163);
        drawProjector("B", 1000, 28, 156, 48, 1040, 163);

        const minute = Math.floor(Date.now() / 60000);
        if (minute !== lastClockMinRef.current) {
          clockLabelRef.current = bangkokClock.format(new Date());
          lastClockMinRef.current = minute;
        }
        drawThemedClock(ctx, themeId, clockLabelRef.current, OFFICE_FONT);

        drawRoundedRect(ctx, 554, 650, 92, 58, 4, "#fff2d4", "#be728c", 2);
        const img = lobbyLogoRef.current;
        if (img && img.naturalWidth > 0) {
          const side = img.naturalWidth;
          ctx.drawImage(
            img,
            side * 0.22,
            side * 0.25,
            side * 0.55,
            side * 0.53,
            572,
            651,
            56,
            54
          );
        }

        const ordered = Array.from(usersRef.current.values()).sort(
          (a, b) => a.y - b.y
        );
        const nowPerf = performance.now();
        const nowMs = Date.now();
        for (const u of ordered) {
          const walking = nowPerf - (u.movedAt || 0) < 150;
          const seed = u.id.split("").reduce((s, ch) => s + ch.charCodeAt(0), 0);
          drawThemedAvatar(
            ctx,
            themeId,
            u.x,
            u.y,
            { ...u.look, skin: SKINS[u.look.skin] || SKINS[1] },
            { t, walking, face: u.face, seed, isMe: u.id === myId }
          );
          ctx.font = `700 12px ${OFFICE_FONT}`;
          ctx.textAlign = "center";
          const micBadge = u.id === myId && micActiveRef.current ? " 🎙" : "";
          const label = `${u.mode === "wfh" ? `${u.name} · WFH` : u.name}${micBadge}`;
          const w = ctx.measureText(label).width + 22;
          drawRoundedRect(
            ctx,
            u.x - w / 2,
            u.y + 6,
            w,
            18,
            9,
            u.id === myId ? "#ffdc59" : "#30302f"
          );
          drawCircle(
            ctx,
            u.x - w / 2 + 9,
            u.y + 15,
            3.5,
            STATUS_INFO[u.status]?.color || "#9a968c"
          );
          ctx.fillStyle = u.id === myId ? "#111" : "#f5f2e8";
          ctx.fillText(label, u.x + 5, u.y + 19);
          if (u.status === "away") {
            ctx.fillStyle = "rgba(255,255,255,.7)";
            ctx.font = `700 13px ${OFFICE_FONT}`;
            ctx.fillText("z", u.x + 18, u.y - 62 - ((t / 300) % 10));
            ctx.fillText("Z", u.x + 24, u.y - 74 - ((t / 300) % 10));
          }
          ctx.textAlign = "left";
        }

        const drawBubble = (text: string, x: number, top: number, bg: string) => {
          ctx.font = `700 13px ${OFFICE_FONT}`;
          ctx.textAlign = "center";
          const width = Math.ceil(ctx.measureText(text).width) + 18;
          const left = Math.min(
            Math.max(4, x - width / 2),
            OFFICE_MAP_WIDTH - width - 4
          );
          const y = Math.max(4, top);
          drawRoundedRect(ctx, left, y, width, 24, 6, bg, "#8b7443", 1.5);
          const tip = Math.min(Math.max(x, left + 8), left + width - 8);
          ctx.fillStyle = bg;
          ctx.fillRect(tip - 3, y + 23, 6, 4);
          ctx.fillStyle = "#403156";
          ctx.fillText(text, left + width / 2, y + 16);
          ctx.textAlign = "left";
        };
        for (const u of ordered) {
          const st = STATUS_INFO[u.status];
          if (st?.bubble && st.paper) drawBubble(st.bubble, u.x, u.y - 99, st.paper);
          if (u.bubble && u.bubbleT && nowMs - u.bubbleT < 5000) {
            const txt = u.bubble.length > 30 ? `${u.bubble.slice(0, 30)}…` : u.bubble;
            drawBubble(txt, u.x, u.y - (st?.bubble ? 128 : 99), "#fff8e8");
          }
        }

        // Sync lightweight zone/nearby React labels only when changed
        const loc = me ? zoneAt(me.x, me.y).name : "ออฟฟิศ";
        if (loc !== lastUiZoneRef.current) {
          lastUiZoneRef.current = loc;
          setZoneName(loc);
        }
        const occupants = me
          ? Array.from(usersRef.current.values())
              .filter((u) => u.id !== myId && inSameMediaRoom(u))
              .map((u) => u.name)
          : [];
        const nearbyKey = occupants.join(",");
        if (nearbyKey !== lastUiNearbyRef.current) {
          lastUiNearbyRef.current = nearbyKey;
          setNearbyNames(occupants);
        }
        refreshMeetingUi(me);
      }

      // 3. Render customizer preview if open
      if (dressOpenRef.current && previewCanvasRef.current) {
        const pv = previewCanvasRef.current.getContext("2d");
        if (pv) {
          pv.clearRect(0, 0, 340, 420);
          pv.fillStyle = "#ffd400";
          pv.beginPath();
          pv.ellipse(170, 330, 90, 22, 0, 0, Math.PI * 2);
          pv.fill();
          const l = draftLookRef.current;
          drawThemedAvatar(
            pv,
            officeThemeRef.current,
            170,
            320,
            { ...l, skin: SKINS[l.skin] || SKINS[1] },
            { scale: 3.6, t, face: 1, seed: 1, isMe: true }
          );
        }
      }

      rafId = window.requestAnimationFrame(loop);
    };
    rafId = window.requestAnimationFrame(loop);

    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
      window.removeEventListener("blur", onBlur);
    };
  }, [broadcastEvent, inSameMediaRoom, isActive, myId, refreshMeetingUi, syncMediaRoom, syncVoice, trackPresence]);

  // ================= UI Handlers =================
  function handleCanvasClick(e: React.MouseEvent<HTMLCanvasElement>) {
    const cv = canvasRef.current;
    if (!cv) return;
    const r = cv.getBoundingClientRect();
    targetRef.current = {
      x: Math.max(18, Math.min(OFFICE_MAP_WIDTH - 18, ((e.clientX - r.left) * cv.width) / r.width)),
      y: Math.max(30, Math.min(OFFICE_MAP_HEIGHT - 10, ((e.clientY - r.top) * cv.height) / r.height)),
    };
  }

  function handleStatusChange(next: OfficeStatus) {
    setMyStatus(next);
    const me = usersRef.current.get(myId);
    if (me) {
      me.status = next;
      syncOnlineList();
      syncVoice();
      trackPresence(true);
    }
  }

  function handleRing(target: OfficeUser) {
    const now = Date.now();
    if (now < nextRingAtRef.current) return;
    nextRingAtRef.current = now + RING_COOLDOWN_MS;
    setRingCooldownActive(true);
    if (ringTimerRef.current !== null) window.clearTimeout(ringTimerRef.current);
    ringTimerRef.current = window.setTimeout(() => {
      ringTimerRef.current = null;
      setRingCooldownActive(false);
    }, RING_COOLDOWN_MS);
    setPublicMessages((prev) => [
      ...prev.slice(-119),
      {
        id: `${now}-${Math.random()}`,
        kind: "ring",
        text: `🔔 กำลังกดกริ่งเรียก ${target.name}`,
        t: now,
      },
    ]);
    broadcastEvent("ring", { from: myId, to: target.id, name: target.name });
  }

  function handleSendPublicChat(e: React.FormEvent) {
    e.preventDefault();
    const text = cleanText(chatDraft, 500).trim();
    const me = usersRef.current.get(myId);
    if (!text || !me) return;
    const zone = zoneAt(me.x, me.y).name;
    const t = Date.now();
    me.bubble = text;
    me.bubbleT = t;
    setPublicMessages((prev) => [
      ...prev.slice(-119),
      {
        id: `${t}-${Math.random()}`,
        kind: "chat",
        name: me.name,
        scope: chatScope,
        zone,
        text,
        t,
      },
    ]);
    broadcastEvent("chat", {
      id: myId,
      name: me.name,
      scope: chatScope,
      zone,
      text,
      t,
    });
    setChatDraft("");
  }

  function handleSendPrivate(invite: boolean) {
    const me = usersRef.current.get(myId);
    const text = cleanText(privateDraft, 500).trim();
    if (!me || privateRecipients.length === 0 || (!invite && !text)) return;
    const now = Date.now();
    if (invite && now < nextInviteAtRef.current) return;
    if (invite) nextInviteAtRef.current = now + 2000;
    const toNames = privateRecipients
      .map((id) => usersRef.current.get(id)?.name)
      .filter(Boolean)
      .join(", ");
    const place = invite ? zoneAt(me.x, me.y).name : "";
    setPrivateMessages((prev) => [
      ...prev.slice(-79),
      {
        id: `${now}-${Math.random()}`,
        from: myId,
        name: me.name,
        toNames: toNames || "ทีม",
        text,
        invite,
        place,
        outgoing: true,
        t: now,
      },
    ]);
    broadcastEvent("private-chat", {
      from: myId,
      name: me.name,
      to: privateRecipients,
      toNames,
      text,
      invite,
      place,
      t: now,
    });
    if (!invite) setPrivateDraft("");
  }

  function handleSaveLook() {
    const cleaned = cleanLook(draftLook);
    try {
      window.localStorage.setItem(LOOK_STORAGE_KEY, JSON.stringify(cleaned));
    } catch {
      // Ignore storage quota errors
    }
    const me = usersRef.current.get(myId);
    if (me) {
      me.look = cleaned;
      trackPresence(true);
    }
    setDressOpen(false);
  }

  function handleMeetingSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!activeMeeting) return;
    const client = cleanText(mtClient, 60).trim();
    if (!client) return;
    const trimmedUrl = mtZoom.trim();
    const zoom = trimmedUrl ? safeZoomUrl(trimmedUrl) : null;
    if (trimmedUrl && !zoom) {
      setMtError("รองรับเฉพาะลิงก์ https:// ของ Zoom, Google Meet หรือ Microsoft Teams");
      return;
    }
    setMtError(null);
    const info: MeetingLiveInfo = {
      client,
      zoom,
      by: spawn.displayName,
      start: Date.now(),
      end: Date.now() + 2 * 3600e3,
    };
    roomsRef.current[activeMeeting.id] = info;
    lastMeetingKeyRef.current = "";
    refreshMeetingUi(usersRef.current.get(myId));
    broadcastEvent("room-set", { room: activeMeeting.id, ...info });
    setMtClient("");
    setMtZoom("");
  }

  function handleMeetingClear() {
    if (!activeMeeting) return;
    roomsRef.current[activeMeeting.id] = null;
    lastMeetingKeyRef.current = "";
    refreshMeetingUi(usersRef.current.get(myId));
    broadcastEvent("room-clear", { room: activeMeeting.id });
  }

  function emitTyping(tab: "public" | "private") {
    const now = performance.now();
    if (now - lastTypingSentRef.current < 1800) return;
    const me = usersRef.current.get(myId);
    if (!me) return;
    if (tab === "private" && privateRecipients.length === 0) return;
    lastTypingSentRef.current = now;
    broadcastEvent("typing", {
      id: myId,
      name: me.name,
      tab,
      ...(tab === "private" ? { to: privateRecipients } : {}),
    });
  }

  async function handleEnableBrowserNotifications() {
    if (typeof window === "undefined" || !("Notification" in window)) return;
    try {
      const perm = await Notification.requestPermission();
      setBrowserNotifPerm(perm);
    } catch {
      // Ignore permission prompt errors
    }
  }

  const otherUsers = onlineUsers.filter((u) => u.id !== myId);
  const publicTypers = Object.values(typingMap)
    .filter((t) => t.tab === "public")
    .map((t) => t.name);
  const privateTypers = Object.values(typingMap)
    .filter((t) => t.tab === "private")
    .map((t) => t.name);
  const myOpenSession = attendance?.myOpenSession ?? null;
  const todayIso = toBangkokDateIso(new Date().toISOString());
  const isStaleOpenSession = Boolean(
    myOpenSession && toBangkokDateIso(myOpenSession.clockIn) !== todayIso
  );
  const currentThemeMeta = OFFICE_THEME_MAP[officeTheme];

  const walkToPoint = useCallback((x: number, y: number) => {
    targetRef.current = { x, y };
    setMobilePane("map");
  }, []);

  return (
    <section className="vo-root space-y-3">
      {/* Attendance Control Bar */}
      <div className="bento-card flex flex-wrap items-center justify-between gap-3 rounded-[22px] px-4 py-3">
        <div className="flex flex-wrap items-center gap-2.5">
          <span
            className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-medium ${
              isStaleOpenSession
                ? "bg-amber-500/20 text-amber-600 dark:text-amber-300"
                : myOpenSession
                ? "bg-emerald-500/15 text-emerald-600 dark:text-emerald-300"
                : "bg-slate-500/10 text-slate-600 dark:text-slate-300"
            }`}
          >
            <span
              className={`h-2 w-2 rounded-full ${
                isStaleOpenSession
                  ? "bg-amber-500 animate-pulse"
                  : myOpenSession
                  ? "bg-emerald-500"
                  : "bg-slate-400"
              }`}
            />
            {isStaleOpenSession && myOpenSession
              ? `⚠️ ลืมลงเวลาออกตั้งแต่ ${toBangkokDateIso(myOpenSession.clockIn)} (${formatBangkokTime(
                  myOpenSession.clockIn,
                  "th"
                )})`
              : myOpenSession
              ? `เข้างานแล้ว · ${myOpenSession.mode === "wfh" ? "WFH" : "Office"} (${formatBangkokTime(
                  myOpenSession.clockIn,
                  "th"
                )})`
              : "ยังไม่ลงเวลาเข้าวันนี้"}
          </span>

          <span
            className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] ${
              rtStatus === "connected"
                ? "bg-emerald-500/10 text-emerald-600 dark:text-emerald-300"
                : rtStatus === "demo"
                ? "bg-amber-500/15 text-amber-600 dark:text-amber-300"
                : rtStatus === "error"
                ? "bg-rose-500/15 text-rose-500"
                : "bg-sky-500/15 text-sky-500"
            }`}
          >
            {rtStatus === "connected"
              ? "Realtime พร้อม"
              : rtStatus === "demo"
              ? "Demo (Local)"
              : rtStatus === "error"
              ? "Realtime ขัดข้อง"
              : "กำลังเชื่อม Realtime…"}
          </span>

          {rtStatus === "error" && (
            <button
              type="button"
              onClick={() => {
                setRtStatus("connecting");
                setRtReconnectNonce((n) => n + 1);
              }}
              className="rounded-full bg-rose-500/20 px-2.5 py-0.5 text-[11px] font-medium text-rose-400 hover:bg-rose-500/30"
            >
              เชื่อมต่อใหม่
            </button>
          )}

          {attendance && (
            <span className="text-[11px] text-slate-500 dark:text-[#8E929B]">
              วันนี้: เข้างาน {attendance.todaySummary.clockedInToday} คน (Office{" "}
              {attendance.todaySummary.officeToday} · WFH{" "}
              {attendance.todaySummary.wfhToday})
            </span>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {!myOpenSession && (
            <div className="inline-flex rounded-full bg-slate-100 p-0.5 text-[11px] dark:bg-[#1A1C21]">
              {(["office", "wfh"] as const).map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => setClockMode(m)}
                  className={`rounded-full px-3 py-1 font-medium transition ${
                    clockMode === m
                      ? "bg-[#111316] text-white dark:bg-white dark:text-[#111316]"
                      : "text-slate-500 dark:text-[#8E929B]"
                  }`}
                >
                  {m === "office" ? "Office" : "WFH"}
                </button>
              ))}
            </div>
          )}

          <input
            type="text"
            value={clockNote}
            onChange={(e) => setClockNote(e.target.value)}
            maxLength={120}
            placeholder="หมายเหตุสั้นๆ (ถ้ามี)"
            className="bento-input w-40 rounded-full px-3 py-1.5 text-xs text-slate-900 dark:text-[#F5F6F8] sm:w-48"
          />

          {myOpenSession ? (
            <button
              type="button"
              disabled={busyClock}
              onClick={() => void handleClockAction("clock_out")}
              className="inline-flex items-center gap-1.5 rounded-full bg-rose-500 px-3.5 py-1.5 text-xs font-medium text-white shadow-sm transition hover:bg-rose-600 disabled:opacity-50"
            >
              <LogOut className="h-3.5 w-3.5" />
              ลงเวลาออก
            </button>
          ) : (
            <button
              type="button"
              disabled={busyClock}
              onClick={() => void handleClockAction("clock_in")}
              className="inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-medium text-white shadow-sm transition hover:opacity-90 disabled:opacity-50"
              style={{ backgroundColor: accentColor }}
            >
              <LogIn className="h-3.5 w-3.5" />
              ลงเวลาเข้า
            </button>
          )}

          <button
            type="button"
            onClick={() => {
              setWorkLogOpen(true);
              void loadAttendance();
            }}
            className="bento-subcard inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs text-slate-700 transition hover:opacity-85 dark:text-[#D5D8E0]"
          >
            <Clock className="h-3.5 w-3.5" />
            ประวัติ
          </button>

          {browserNotifPerm === "default" && (
            <button
              type="button"
              onClick={() => void handleEnableBrowserNotifications()}
              className="bento-subcard inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs text-slate-700 transition hover:opacity-85 dark:text-[#D5D8E0]"
              title="เปิดการแจ้งเตือนบนเดสก์ท็อปเมื่อมีข้อความเข้า"
            >
              <Bell className="h-3.5 w-3.5" />
              แจ้งเตือน
            </button>
          )}
        </div>
      </div>

      {clockMsg && (
        <p className="rounded-xl bg-sky-500/10 px-3.5 py-2 text-xs text-sky-600 dark:text-sky-300">
          {clockMsg}
        </p>
      )}

      {incomingGameInvite && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[#806b3e] bg-[#26231c] px-4 py-2.5 text-xs text-[#f8f3e8]">
          <span className="font-bold text-[#ffd43a]">
            {(() => {
              const meta = ARCADE_GAMES.find((g) => g.id === incomingGameInvite.game);
              return `${meta?.icon ?? "🎮"} ${incomingGameInvite.fromName} เปิดห้องชวนเล่น ${meta?.label ?? incomingGameInvite.game}!`;
            })()}
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                setActiveGameInvite(incomingGameInvite);
                setActiveMiniGame(incomingGameInvite.game);
                setIncomingGameInvite(null);
              }}
              className="rounded-full bg-[#ffd43a] px-3.5 py-1 text-xs font-bold text-[#272116] hover:bg-[#ffe477]"
            >
              เข้าร่วมห้องแข่ง
            </button>
            <button
              type="button"
              onClick={() => setIncomingGameInvite(null)}
              className="text-[#bab5a9] hover:text-white"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>
      )}

      {/* Mobile View Switcher */}
      <div className="flex gap-1.5 lg:hidden">
        {(
          [
            ["map", "แผนที่"],
            ["chat", unreadPrivate ? `แชท (${unreadPrivate})` : "แชท"],
            ["team", `ทีม (${onlineUsers.length})`],
            ["me", "ตัวฉัน"],
          ] as const
        ).map(([id, label]) => (
          <button
            key={id}
            type="button"
            onClick={() => {
              setMobilePane(id);
              if (id === "chat" && chatTab === "private") setUnreadPrivate(0);
            }}
            className={`flex-1 rounded-full py-1.5 text-xs font-medium transition ${
              mobilePane === id
                ? "bg-[#ffd43a] text-[#272116]"
                : "bento-subcard text-slate-600 dark:text-[#A1A6B0]"
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {/* Main Stage + Sidebar */}
      <div className="grid overflow-hidden rounded-[24px] border border-[#594d31] bg-[#19191b] text-[#f8f3e8] shadow-xl lg:grid-cols-[minmax(0,1fr)_328px]">
        {/* Map Stage */}
        <div
          style={{ background: currentThemeMeta.stageBg }}
          className={`relative flex flex-col items-center justify-center p-3 sm:p-4 ${
            mobilePane === "map" ? "flex" : "hidden lg:flex"
          }`}
        >
          {/* Theme Switcher + Quick Teleport Bar */}
          <div className="mb-2.5 flex w-full max-w-[1200px] flex-wrap items-center justify-between gap-2">
            <div className="inline-flex flex-wrap items-center gap-1">
              {(
                [
                  ["🪑 โต๊ะฉัน", spawn.x, spawn.y],
                  ["📋 Meeting A", 730, 195],
                  ["📋 Meeting B", 1040, 195],
                  ["☕ มุมกาแฟ", 172, 640],
                  ["🛋️ โซนพักผ่อน", 1005, 650],
                ] as const
              ).map(([label, tx, ty]) => (
                <button
                  key={label}
                  type="button"
                  onClick={() => walkToPoint(tx, ty)}
                  className="rounded-full border border-[#41403c] bg-[#19191b]/80 px-2.5 py-1 text-[11px] text-[#e5e0d5] transition hover:border-[#ffd43a] hover:text-[#ffd43a]"
                >
                  {label}
                </button>
              ))}
            </div>
            <div className="inline-flex flex-wrap items-center gap-1 rounded-full border border-[#41403c] bg-[#19191b]/85 p-1">
              {OFFICE_THEMES.map((t) => {
                const active = officeTheme === t.id;
                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => handleSelectTheme(t.id)}
                    className={`rounded-full px-2.5 py-1 text-[11px] font-semibold transition ${
                      active
                        ? "bg-[#ffd43a] text-[#272116] shadow-sm"
                        : "text-[#bab5a9] hover:text-white"
                    }`}
                  >
                    {t.icon} {t.label}
                  </button>
                );
              })}
            </div>
          </div>

          {videoTiles.length > 0 && (
            <div className="mb-3 flex flex-wrap justify-center gap-2">
              {videoTiles.map((tile) => (
                <VideoStreamTile key={tile.id} tile={tile} />
              ))}
            </div>
          )}

          <canvas
            ref={canvasRef}
            width={OFFICE_MAP_WIDTH}
            height={OFFICE_MAP_HEIGHT}
            data-pixelated={currentThemeMeta.pixelated ? "true" : "false"}
            onClick={handleCanvasClick}
            aria-label="แผนที่ออฟฟิศเสมือน BUNJONGKID"
            className="vo-canvas h-auto w-full max-w-[1200px] cursor-pointer rounded"
          />

          <p className="mt-2 text-center text-[11px] text-[#bab5a9]">
            คลิกบนแผนที่ หรือใช้ปุ่มลูกศร / W A S D เพื่อเดิน · เข้าห้อง Meeting หรือห้องส่วนตัวเพื่อเปิดไมค์/กล้อง · เดินไปมุมกาแฟเพื่อเล่นมินิเกม
          </p>
          {zoneName === "มุมกาแฟ" && (
            <button
              type="button"
              onClick={() => setActiveMiniGame("worms")}
              className="mt-2 inline-flex items-center gap-1.5 rounded-full bg-[#ffd43a] px-4 py-1.5 text-xs font-bold text-[#272116] shadow-md transition hover:bg-[#ffe477]"
            >
              <Gamepad2 className="h-3.5 w-3.5" />
              เปิดมุมเกมกาแฟ (10 เกม · 2–10 คน)
            </button>
          )}
        </div>

        {/* Office Sidebar */}
        <aside
          className={`flex max-h-[760px] flex-col border-t border-[#594d31] bg-[#19191b] lg:border-t-0 lg:border-l ${
            mobilePane === "map" ? "hidden lg:flex" : "flex"
          }`}
        >
          {/* Brand Header */}
          <div className="flex items-center gap-2.5 bg-[#1e1d1b] px-4 py-2.5 text-[#ffe077]">
            <span className="relative h-10 w-10 shrink-0 overflow-hidden rounded-lg bg-[#fff9e9]">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/virtual-office/bjk-logo.png"
                alt="BUNJONGKID"
                className="absolute left-1/2 top-1/2 h-[78px] w-[78px] max-w-none -translate-x-1/2 -translate-y-1/2"
              />
            </span>
            <div className="min-w-0">
              <p className="truncate text-sm font-extrabold tracking-wide">
                BUNJONGKID OFFICE
              </p>
              <p className="truncate text-[11px] text-[#bab5a9]">
                {spawn.displayName} · {spawn.role}
              </p>
            </div>
          </div>

          {/* Location + Meeting Room Controls */}
          <div
            className={`border-b border-[#41403c] px-4 py-2.5 ${
              mobilePane === "me" || mobilePane === "map" ? "block" : "hidden lg:block"
            }`}
          >
            <p className="text-[11px] font-bold tracking-wider text-[#f7cf50]">
              คุณอยู่ที่
            </p>
            <p className="text-base font-bold text-[#f8f3e8]">{zoneName}</p>
            {nearbyNames.length > 0 && (
              <p className="text-[11px] text-[#bab5a9]">
                ในห้อง: {nearbyNames.join(", ")}
              </p>
            )}

            {zoneName === "มุมกาแฟ" && (
              <div className="mt-2.5 space-y-2 rounded-xl border border-[#806b3e] bg-[#262627] p-2.5">
                <p className="flex items-center gap-1.5 text-[11px] font-bold text-[#ffd43a]">
                  <Coffee className="h-3.5 w-3.5" />
                  Coffee Arcade (10 เกม · 2–10 คน)
                </p>
                <div className="flex flex-wrap gap-1">
                  {ARCADE_GAMES.map((g) => (
                    <button
                      key={g.id}
                      type="button"
                      onClick={() => setActiveMiniGame(g.id)}
                      className="rounded-lg bg-[#ffd43a] px-2 py-1 text-[10px] font-bold text-[#272116] hover:bg-[#ffe477]"
                    >
                      {g.icon} {g.label}
                    </button>
                  ))}
                  <button
                    type="button"
                    onClick={() => setActiveMiniGame("leaderboard")}
                    className="rounded-lg border border-[#41403c] bg-[#19191b] px-2 py-1 text-[10px] font-bold text-[#ffd43a]"
                  >
                    🏆 อันดับ
                  </button>
                </div>
              </div>
            )}

            {activeMeeting && (
              <div className="mt-2.5 space-y-2 rounded-xl border border-[#41403c] bg-[#262627] p-2.5">
                <p className="text-[11px] font-bold text-[#f7cf50]">
                  {activeMeeting.name.toUpperCase()}
                </p>
                {activeMeeting.live && (
                  <div className="rounded-lg border border-[#f07d8d] bg-[#3b252b] px-2.5 py-2 text-xs">
                    <div className="flex items-center gap-1.5 text-[10px]">
                      <span className="rounded bg-[#f07d8d] px-1.5 py-0.5 font-bold text-white">
                        LIVE
                      </span>
                      <span>
                        {formatBangkokTime(
                          new Date(activeMeeting.live.start).toISOString(),
                          "th"
                        )}
                        –
                        {formatBangkokTime(
                          new Date(activeMeeting.live.end).toISOString(),
                          "th"
                        )}
                      </span>
                    </div>
                    <p className="mt-1 text-sm font-bold">{activeMeeting.live.client}</p>
                    <p className="text-[10px] text-[#bab5a9]">
                      ตั้งโดย {activeMeeting.live.by}
                    </p>
                    {activeMeeting.live.zoom && (
                      <a
                        href={activeMeeting.live.zoom}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="mt-1.5 block rounded-lg bg-[#1766bb] py-1 text-center text-xs font-bold text-white hover:opacity-90"
                      >
                        {meetingLinkLabel(activeMeeting.live.zoom)}
                      </a>
                    )}
                  </div>
                )}
                <form onSubmit={handleMeetingSubmit} className="space-y-1.5">
                  <input
                    value={mtClient}
                    onChange={(e) => setMtClient(e.target.value)}
                    placeholder="ชื่อลูกค้า (ขึ้นจอโปรเจคเตอร์)"
                    maxLength={60}
                    className="w-full rounded-lg border border-[#41403c] bg-[#19191b] px-2.5 py-1.5 text-xs text-[#f8f3e8]"
                  />
                  <input
                    value={mtZoom}
                    onChange={(e) => {
                      setMtZoom(e.target.value);
                      if (mtError) setMtError(null);
                    }}
                    placeholder="ลิงก์ Zoom / Meet / Teams (ไม่บังคับ)"
                    className="w-full rounded-lg border border-[#41403c] bg-[#19191b] px-2.5 py-1.5 text-xs text-[#f8f3e8]"
                  />
                  {mtError && (
                    <p className="text-[10px] text-rose-400">{mtError}</p>
                  )}
                  <div className="flex gap-1.5">
                    <button
                      type="submit"
                      className="flex-1 rounded-lg bg-[#ffd43a] py-1.5 text-xs font-bold text-[#272116] hover:bg-[#ffe477]"
                    >
                      ขึ้นจอ
                    </button>
                    {activeMeeting.live && (
                      <button
                        type="button"
                        onClick={handleMeetingClear}
                        className="rounded-lg border border-[#41403c] px-2.5 py-1.5 text-xs text-[#f8f3e8]"
                      >
                        ล้างจอ
                      </button>
                    )}
                  </div>
                </form>
              </div>
            )}
          </div>

          {/* My Profile & Media Controls */}
          <div
            className={`space-y-2 border-b border-[#41403c] px-4 py-2.5 ${
              mobilePane === "me" || mobilePane === "map" ? "block" : "hidden lg:block"
            }`}
          >
            {videoTiles.length > 0 && (
              <div className="mb-2 flex flex-wrap justify-center gap-2 lg:hidden">
                {videoTiles.map((tile) => (
                  <VideoStreamTile key={`m-${tile.id}`} tile={tile} />
                ))}
              </div>
            )}
            <select
              value={myStatus}
              onChange={(e) => handleStatusChange(e.target.value as OfficeStatus)}
              className="w-full rounded-lg border border-[#41403c] bg-[#262627] px-2.5 py-1.5 text-xs text-[#f8f3e8]"
            >
              <option value="available">🟢 ว่าง</option>
              <option value="busy">🔴 ติดประชุม / โฟกัส</option>
              <option value="away">🟠 ไม่อยู่</option>
              <option value="lunch">🍚 กินข้าว</option>
              <option value="restroom">🚻 เข้าห้องน้ำ</option>
            </select>

            <div className="grid grid-cols-2 gap-1.5">
              <button
                type="button"
                disabled={!inMediaRoom || mediaBusy.video}
                onClick={() => toggleMedia("video")}
                className={`inline-flex items-center justify-center gap-1 rounded-lg py-1.5 text-xs font-bold transition disabled:cursor-not-allowed disabled:bg-[#2e2d2b] disabled:text-[#bab5a9] ${
                  camActive
                    ? "bg-[#ffd43a] text-[#272116]"
                    : "bg-[#3e2930] text-[#ffd3d7]"
                }`}
              >
                {camActive ? <VideoOff className="h-3.5 w-3.5" /> : <Video className="h-3.5 w-3.5" />}
                {camActive ? "ปิดกล้อง" : "กล้อง"}
              </button>
              <button
                type="button"
                disabled={!inMediaRoom || mediaBusy.audio}
                onClick={() => toggleMedia("audio")}
                className={`inline-flex items-center justify-center gap-1 rounded-lg py-1.5 text-xs font-bold transition disabled:cursor-not-allowed disabled:bg-[#2e2d2b] disabled:text-[#bab5a9] ${
                  micActive || (micReadyUi && !micMutedUi)
                    ? "bg-[#ffd43a] text-[#272116]"
                    : "bg-[#3e2930] text-[#ffd3d7]"
                }`}
              >
                {micActive ? <MicOff className="h-3.5 w-3.5" /> : <Mic className="h-3.5 w-3.5" />}
                {micActive ? "ปิดไมค์" : micReadyUi && !micMutedUi ? "ไมค์พร้อม" : "ไมค์"}
              </button>
            </div>

            <div className="flex gap-1.5">
              <button
                type="button"
                onClick={() => {
                  setDraftLook(loadStoredLook());
                  setDressOpen(true);
                }}
                className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg border border-[#41403c] bg-[#262627] py-1.5 text-xs text-[#f8f3e8] hover:border-[#f7cf50]"
              >
                <Shirt className="h-3.5 w-3.5" />
                แต่งตัว
              </button>
              {audioBlocked && (
                <button
                  type="button"
                  onClick={() => {
                    for (const [id, peer] of peersRef.current) syncPeerAudio(id, peer);
                  }}
                  className="inline-flex items-center gap-1 rounded-lg bg-[#ffd43a] px-2.5 py-1.5 text-[11px] font-bold text-[#272116]"
                >
                  <Volume2 className="h-3.5 w-3.5" />
                  เปิดเสียง
                </button>
              )}
            </div>
            <p className="text-[11px] text-[#bab5a9]">{mediaHint}</p>
          </div>

          {/* Online Team List */}
          <div
            className={`max-h-[150px] overflow-y-auto border-b border-[#41403c] px-4 py-2.5 ${
              mobilePane === "team" || mobilePane === "map" ? "block" : "hidden lg:block"
            }`}
          >
            <p className="mb-1.5 text-[11px] font-bold tracking-wider text-[#f7cf50]">
              ในออฟฟิศ ({onlineUsers.length})
            </p>
            <div className="space-y-1.5">
              {onlineUsers.map((u) => {
                const st = STATUS_INFO[u.status];
                return (
                  <div key={u.id} className="flex items-center gap-2 text-xs">
                    <span
                      className="h-2.5 w-2.5 shrink-0 rounded-full"
                      style={{ backgroundColor: st?.color || "#9a968c" }}
                    />
                    <button
                      type="button"
                      onClick={() => walkToPoint(u.x, u.y)}
                      title={u.id === myId ? "ตำแหน่งของคุณ" : `เดินไปหา ${u.name}`}
                      className="truncate text-left font-medium hover:text-[#ffd43a]"
                    >
                      {u.name}
                      {u.id === myId ? " (คุณ)" : ""}
                    </button>
                    {u.mode && (
                      <span className="rounded bg-[#262627] px-1.5 py-0.5 text-[9px] text-[#f7cf50]">
                        {u.mode.toUpperCase()}
                      </span>
                    )}
                    <span className="ml-auto truncate text-[10px] text-[#bab5a9]">
                      {ABSENT_STATUSES.has(u.status) ? st?.label : u.role}
                    </span>
                    {u.id !== myId && (
                      <button
                        type="button"
                        disabled={ringCooldownActive}
                        onClick={() => handleRing(u)}
                        className="inline-flex shrink-0 items-center gap-0.5 rounded-md border border-[#41403c] px-1.5 py-0.5 text-[10px] text-[#ffd43a] disabled:opacity-40"
                        title={`เรียก ${u.name}`}
                      >
                        <Bell className="h-3 w-3" />
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          {/* Chat Pane */}
          <div
            className={`flex min-h-[260px] flex-1 flex-col ${
              mobilePane === "chat" || mobilePane === "map" ? "flex" : "hidden lg:flex"
            }`}
          >
            <div className="flex gap-1.5 border-b border-[#41403c] px-3 py-2">
              <button
                type="button"
                onClick={() => setChatTab("public")}
                className={`flex-1 rounded-lg py-1 text-xs font-bold ${
                  chatTab === "public"
                    ? "bg-[#ffd43a] text-[#272116]"
                    : "text-[#bab5a9]"
                }`}
              >
                แชทรวม
              </button>
              <button
                type="button"
                onClick={() => {
                  setChatTab("private");
                  setUnreadPrivate(0);
                }}
                className={`flex-1 rounded-lg py-1 text-xs font-bold ${
                  chatTab === "private"
                    ? "bg-[#ffd43a] text-[#272116]"
                    : "text-[#bab5a9]"
                }`}
              >
                {unreadPrivate > 0 ? `ส่วนตัว (${unreadPrivate})` : "แชทส่วนตัว"}
              </button>
            </div>

            {chatTab === "public" ? (
              <div className="flex min-h-0 flex-1 flex-col">
                <div className="flex-1 space-y-1.5 overflow-y-auto px-3 py-2 text-xs">
                  {publicMessages.map((m) =>
                    m.kind === "chat" ? (
                      <p key={m.id} className="leading-relaxed break-words">
                        <b className="text-[#f7cf50]">{m.name}</b>
                        {m.scope === "zone" && (
                          <span className="text-[10px] text-[#bab5a9]">
                            {" "}
                            · {m.zone}
                          </span>
                        )}
                        : {m.text}
                      </p>
                    ) : (
                      <p
                        key={m.id}
                        className={`text-[11px] ${
                          m.kind === "ring" ? "text-[#ffda72]" : "text-[#bab5a9]"
                        }`}
                      >
                        {m.text}
                      </p>
                    )
                  )}
                  <div ref={logEndRef} />
                </div>
                {publicTypers.length > 0 && (
                  <p className="px-3 pb-1 text-[11px] text-[#f7cf50] animate-pulse">
                    {publicTypers.join(", ")} กำลังพิมพ์…
                  </p>
                )}
                <form
                  onSubmit={handleSendPublicChat}
                  className="flex gap-1.5 border-t border-[#41403c] p-2.5"
                >
                  <select
                    value={chatScope}
                    onChange={(e) =>
                      setChatScope(e.target.value === "zone" ? "zone" : "all")
                    }
                    className="rounded-lg border border-[#41403c] bg-[#262627] px-1.5 py-1 text-[11px] text-[#f8f3e8]"
                  >
                    <option value="all">ทุกคน</option>
                    <option value="zone">ในห้องนี้</option>
                  </select>
                  <input
                    value={chatDraft}
                    onChange={(e) => {
                      setChatDraft(e.target.value);
                      if (e.target.value.trim()) emitTyping("public");
                    }}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
                        e.preventDefault();
                        handleSendPublicChat(e);
                      }
                    }}
                    placeholder="พิมพ์ข้อความ…"
                    maxLength={500}
                    className="min-w-0 flex-1 rounded-lg border border-[#41403c] bg-[#262627] px-2.5 py-1 text-xs text-[#f8f3e8]"
                  />
                  <button
                    type="submit"
                    className="rounded-lg bg-[#ffd43a] px-3 py-1 text-xs font-bold text-[#272116]"
                  >
                    ส่ง
                  </button>
                </form>
              </div>
            ) : (
              <div className="flex min-h-0 flex-1 flex-col">
                <div className="flex-1 space-y-2 overflow-y-auto px-3 py-2 text-xs">
                  {privateMessages.length === 0 && (
                    <p className="text-[11px] text-[#bab5a9]">
                      เลือกผู้รับด้านล่างเพื่อส่งข้อความส่วนตัวหรือชวนมาหา
                    </p>
                  )}
                  {privateMessages.map((m) => (
                    <div
                      key={m.id}
                      className={`rounded-lg bg-[#262627] p-2 ${
                        m.invite ? "border-l-2 border-[#f7cf50]" : ""
                      }`}
                    >
                      <p className="font-bold text-[#f7cf50]">
                        {m.outgoing ? `ถึง ${m.toNames}` : m.name}
                      </p>
                      {m.invite && (
                        <p className="text-[11px] text-[#f8f3e8]">
                          📍 ชวนมาหาที่ {m.place}
                        </p>
                      )}
                      {m.text && <p className="break-words">{m.text}</p>}
                      {!m.outgoing && m.invite && (
                        <button
                          type="button"
                          onClick={() => {
                            const peer = usersRef.current.get(m.from);
                            if (peer) {
                              targetRef.current = { x: peer.x, y: peer.y };
                              setMobilePane("map");
                            }
                          }}
                          className="mt-1 rounded bg-[#ffd43a] px-2 py-0.5 text-[10px] font-bold text-[#272116]"
                        >
                          เดินไปหา {m.name}
                        </button>
                      )}
                    </div>
                  ))}
                  <div ref={privateEndRef} />
                </div>
                {privateTypers.length > 0 && (
                  <p className="px-3 pb-1 text-[11px] text-[#f7cf50] animate-pulse">
                    {privateTypers.join(", ")} กำลังพิมพ์…
                  </p>
                )}
                <div className="space-y-1.5 border-t border-[#41403c] p-2.5">
                  <div className="flex flex-wrap gap-1.5">
                    {otherUsers.length === 0 ? (
                      <span className="text-[11px] text-[#bab5a9]">
                        ยังไม่มีคนอื่นออนไลน์
                      </span>
                    ) : (
                      otherUsers.map((u) => {
                        const checked = privateRecipients.includes(u.id);
                        return (
                          <button
                            key={u.id}
                            type="button"
                            onClick={() =>
                              setPrivateRecipients((prev) =>
                                checked
                                  ? prev.filter((id) => id !== u.id)
                                  : [...prev, u.id]
                              )
                            }
                            className={`rounded-full px-2 py-0.5 text-[10px] border ${
                              checked
                                ? "border-[#ffd43a] bg-[#ffd43a] font-bold text-[#272116]"
                                : "border-[#41403c] text-[#bab5a9]"
                            }`}
                          >
                            {u.name}
                          </button>
                        );
                      })
                    )}
                  </div>
                  <input
                    value={privateDraft}
                    onChange={(e) => {
                      setPrivateDraft(e.target.value);
                      if (e.target.value.trim()) emitTyping("private");
                    }}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
                        e.preventDefault();
                        handleSendPrivate(false);
                      }
                    }}
                    placeholder="ข้อความส่วนตัว…"
                    maxLength={500}
                    className="w-full rounded-lg border border-[#41403c] bg-[#262627] px-2.5 py-1 text-xs text-[#f8f3e8]"
                  />
                  <div className="flex gap-1.5">
                    <button
                      type="button"
                      disabled={privateRecipients.length === 0 || !privateDraft.trim()}
                      onClick={() => handleSendPrivate(false)}
                      className="flex-1 rounded-lg border border-[#41403c] bg-[#262627] py-1 text-xs text-[#f8f3e8] disabled:opacity-40"
                    >
                      ส่งข้อความ
                    </button>
                    <button
                      type="button"
                      disabled={privateRecipients.length === 0}
                      onClick={() => handleSendPrivate(true)}
                      className="flex-1 rounded-lg bg-[#ffd43a] py-1 text-xs font-bold text-[#272116] disabled:opacity-40"
                    >
                      ชวนมาหา
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>
        </aside>
      </div>

      {/* Avatar Customizer Modal */}
      {dressOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4">
          <div className="w-full max-w-[540px] rounded-2xl border-2 border-[#806b3e] bg-[#19191b] p-5 text-[#f8f3e8] shadow-2xl">
            <div className="mb-3 flex items-center justify-between">
              <h3 className="text-lg font-extrabold text-[#f7cf50]">แต่งตัว</h3>
              <button
                type="button"
                onClick={() => setDressOpen(false)}
                className="text-[#bab5a9] hover:text-white"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="flex flex-col gap-4 sm:flex-row">
              <canvas
                ref={previewCanvasRef}
                width={340}
                height={420}
                data-pixelated={currentThemeMeta.pixelated ? "true" : "false"}
                className="vo-canvas h-[210px] w-[170px] shrink-0 self-center rounded-lg bg-[#32302a]"
              />
              <div className="flex-1 space-y-2.5 text-xs">
                <div>
                  <p className="mb-1 font-bold text-[#f7cf50]">สีผิว</p>
                  <div className="flex flex-wrap gap-1.5">
                    {SKINS.map((c, i) => (
                      <button
                        key={c}
                        type="button"
                        onClick={() => setDraftLook((p) => ({ ...p, skin: i }))}
                        className={`h-6 w-6 rounded-full border-2 ${
                          draftLook.skin === i ? "border-[#f7cf50]" : "border-transparent"
                        }`}
                        style={{ backgroundColor: c }}
                      />
                    ))}
                  </div>
                </div>
                <div>
                  <p className="mb-1 font-bold text-[#f7cf50]">ทรงผม</p>
                  <div className="flex flex-wrap gap-1">
                    {HAIRS.map((h, i) => (
                      <button
                        key={h}
                        type="button"
                        onClick={() => setDraftLook((p) => ({ ...p, hair: i }))}
                        className={`rounded-md px-2 py-1 ${
                          draftLook.hair === i
                            ? "bg-[#ffd43a] font-bold text-[#111]"
                            : "bg-[#262627] text-[#f8f3e8]"
                        }`}
                      >
                        {h}
                      </button>
                    ))}
                  </div>
                </div>
                <div>
                  <p className="mb-1 font-bold text-[#f7cf50]">สีผม</p>
                  <div className="flex flex-wrap gap-1.5">
                    {HAIR_COLORS.map((c) => (
                      <button
                        key={c}
                        type="button"
                        onClick={() => setDraftLook((p) => ({ ...p, hairColor: c }))}
                        className={`h-6 w-6 rounded-full border-2 ${
                          draftLook.hairColor === c ? "border-[#f7cf50]" : "border-transparent"
                        }`}
                        style={{ backgroundColor: c }}
                      />
                    ))}
                  </div>
                </div>
                <div>
                  <p className="mb-1 font-bold text-[#f7cf50]">ชุด</p>
                  <div className="flex flex-wrap gap-1">
                    {OUTFITS.map((o, i) => (
                      <button
                        key={o}
                        type="button"
                        onClick={() => setDraftLook((p) => ({ ...p, outfit: i }))}
                        className={`rounded-md px-2 py-1 ${
                          draftLook.outfit === i
                            ? "bg-[#ffd43a] font-bold text-[#111]"
                            : "bg-[#262627] text-[#f8f3e8]"
                        }`}
                      >
                        {o}
                      </button>
                    ))}
                  </div>
                </div>
                <div>
                  <p className="mb-1 font-bold text-[#f7cf50]">สีชุด</p>
                  <div className="flex flex-wrap gap-1.5">
                    {OUTFIT_COLORS.map((c) => (
                      <button
                        key={c}
                        type="button"
                        onClick={() => setDraftLook((p) => ({ ...p, outfitColor: c }))}
                        className={`h-6 w-6 rounded-full border-2 ${
                          draftLook.outfitColor === c ? "border-[#f7cf50]" : "border-transparent"
                        }`}
                        style={{ backgroundColor: c }}
                      />
                    ))}
                  </div>
                </div>
                <div>
                  <p className="mb-1 font-bold text-[#f7cf50]">เครื่องประดับ</p>
                  <div className="flex flex-wrap gap-1">
                    {ACCS.map((a, i) => (
                      <button
                        key={a}
                        type="button"
                        onClick={() => setDraftLook((p) => ({ ...p, acc: i }))}
                        className={`rounded-md px-2 py-1 ${
                          draftLook.acc === i
                            ? "bg-[#ffd43a] font-bold text-[#111]"
                            : "bg-[#262627] text-[#f8f3e8]"
                        }`}
                      >
                        {a}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            </div>
            <div className="mt-4 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setDressOpen(false)}
                className="rounded-lg border border-[#41403c] px-4 py-1.5 text-xs"
              >
                ยกเลิก
              </button>
              <button
                type="button"
                onClick={handleSaveLook}
                className="rounded-lg bg-[#ffd43a] px-4 py-1.5 text-xs font-bold text-[#272116]"
              >
                บันทึก
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Coffee Corner 7-Game Arcade Modal */}
      {activeMiniGame && (
        <ArcadeHubModal
          initialTab={activeMiniGame}
          initialInvite={activeGameInvite}
          myId={myId}
          myName={spawn.displayName}
          sendPacket={sendArcadePacket}
          registerListener={registerGameListener}
          onClose={() => {
            setActiveMiniGame(null);
            setActiveGameInvite(null);
          }}
        />
      )}

      {/* Attendance History Modal */}
      {workLogOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4">
          <div className="max-h-[80vh] w-full max-w-[560px] overflow-auto rounded-2xl border border-slate-700 bg-[#19191b] p-5 text-[#f8f3e8] shadow-2xl">
            <div className="mb-3 flex items-center justify-between">
              <div>
                <h3 className="text-base font-bold text-[#f7cf50]">
                  บันทึกเวลางานของฉัน
                </h3>
                <p className="text-[11px] text-[#bab5a9]">
                  เวลาไทย · 30 รายการล่าสุด (วันนี้ {todayIso})
                </p>
              </div>
              <button
                type="button"
                onClick={() => setWorkLogOpen(false)}
                className="text-[#bab5a9] hover:text-white"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            {(attendance?.mySessions.length ?? 0) === 0 ? (
              <p className="py-6 text-center text-xs text-[#bab5a9]">
                ยังไม่มีบันทึกเวลางาน
              </p>
            ) : (
              <table className="w-full text-left text-xs tabular-nums">
                <thead>
                  <tr className="border-b border-[#41403c] text-[11px] text-[#bab5a9]">
                    <th className="py-2 pr-2">โหมด</th>
                    <th className="py-2 pr-2">เวลาเข้า</th>
                    <th className="py-2 pr-2">เวลาออก</th>
                    <th className="py-2 text-right">รวม</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#41403c]/60">
                  {attendance?.mySessions.map((s) => (
                    <tr key={s.id}>
                      <td className="py-2 pr-2">
                        <span
                          className={`rounded px-1.5 py-0.5 text-[10px] font-bold ${
                            s.mode === "wfh"
                              ? "bg-sky-500/20 text-sky-300"
                              : "bg-emerald-500/20 text-emerald-300"
                          }`}
                        >
                          {s.mode === "wfh" ? "WFH" : "Office"}
                        </span>
                      </td>
                      <td className="py-2 pr-2">{formatThaiDateTime(s.clockIn)}</td>
                      <td className="py-2 pr-2">
                        {s.clockOut ? formatThaiDateTime(s.clockOut) : "ยังไม่ลงเวลาออก"}
                      </td>
                      <td className="py-2 text-right text-[#bab5a9]">
                        {formatDurationThai(s.clockIn, s.clockOut)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </div>
      )}
    </section>
  );
}
