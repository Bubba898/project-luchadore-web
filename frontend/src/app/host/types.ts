export type RoomSnapshot = {
  code: string;
  hostId: number;
  state: string;
  players: Array<{ id: number; name: string; emoji: string; connected: boolean }>;
  round: { id: number; maskId: string; startedAt: number } | null;
  settings: {
    startDelaySeconds: number;
    previewSeconds: number;
    playSeconds: number;
    votingEnabled: boolean;
    votingSeconds: number;
  };
  timers: { phaseEndsAt: number | null };
};

export type AssetsRegistry = {
  masks: Array<{ id: string; src: string; width?: number; height?: number }>;
  pieces: Array<{ id: string; src: string; width?: number; height?: number }>;
};
