// Saved clients and settings.
// Inside claude.ai the artifact's private per-user db keeps saved clients across devices;
// anywhere else they live in this browser's localStorage.

import { runtime } from "../ai/client";

export interface SavedClient {
  id: string;
  savedAt: number;
  name: string;
  summary: string;
  data: unknown;
}

const LS_CLIENTS = "planmitra.clients.v1";

function lsGet<T>(key: string, fallback: T): T {
  try {
    const v = localStorage.getItem(key);
    return v ? (JSON.parse(v) as T) : fallback;
  } catch {
    return fallback;
  }
}

function lsSet(key: string, value: unknown) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    /* private mode or full */
  }
}

export const local = { get: lsGet, set: lsSet };

interface DbLike {
  collection: (path: string) => { get: () => Promise<{ docs: { id: string; data: () => unknown }[] }> };
  doc: (path: string) => { set: (v: unknown) => Promise<void>; delete: () => Promise<void> };
}

let cloud: Promise<{ db: DbLike; base: string } | null> | null = null;

function cloudStore() {
  if (cloud) return cloud;
  cloud = (async () => {
    const rt = runtime();
    if (!rt) return null;
    try {
      const [db, user] = await Promise.all([rt.use("db"), rt.use("user")]);
      if (!db || !user) return null;
      const id = await user.id();
      return id ? { db: db as DbLike, base: "data/users/" + id } : null;
    } catch {
      return null;
    }
  })();
  return cloud;
}

export async function storageKind(): Promise<"cloud" | "browser"> {
  return (await cloudStore()) ? "cloud" : "browser";
}

function withTimeout<T>(p: Promise<T>, ms: number): Promise<T> {
  return new Promise((resolve, reject) => {
    const t = setTimeout(() => reject(new Error("timeout")), ms);
    p.then((v) => { clearTimeout(t); resolve(v); }, (e) => { clearTimeout(t); reject(e); });
  });
}

export async function listClients(): Promise<SavedClient[]> {
  const c = await cloudStore();
  if (c) {
    try {
      const snap = await withTimeout(c.db.collection(c.base).get(), 10000);
      return snap.docs.map((d) => d.data() as SavedClient).filter((x) => x && x.id).sort((a, b) => b.savedAt - a.savedAt);
    } catch {
      /* fall through to browser copy */
    }
  }
  return lsGet<SavedClient[]>(LS_CLIENTS, []).sort((a, b) => b.savedAt - a.savedAt);
}

export async function saveClient(item: SavedClient): Promise<"cloud" | "browser"> {
  const list = lsGet<SavedClient[]>(LS_CLIENTS, []).filter((x) => x.id !== item.id);
  lsSet(LS_CLIENTS, [item, ...list].slice(0, 200));
  const c = await cloudStore();
  if (c) {
    try {
      await c.db.doc(`${c.base}/${item.id}`).set(JSON.parse(JSON.stringify(item)));
      return "cloud";
    } catch {
      /* browser copy kept */
    }
  }
  return "browser";
}

export async function deleteClient(id: string): Promise<void> {
  lsSet(LS_CLIENTS, lsGet<SavedClient[]>(LS_CLIENTS, []).filter((x) => x.id !== id));
  const c = await cloudStore();
  if (c) {
    try {
      await c.db.doc(`${c.base}/${id}`).delete();
    } catch {
      /* ignore */
    }
  }
}
