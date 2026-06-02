import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

async function fetchAvatarUrls(userIds: number[]): Promise<Record<number, string | null>> {
  const map: Record<number, string | null> = {};
  if (userIds.length === 0) return map;
  try {
    const r = await fetch(
      `https://thumbnails.roblox.com/v1/users/avatar-headshot?userIds=${userIds.join(",")}&size=150x150&format=Png&isCircular=true`,
    );
    if (r.ok) {
      const j = (await r.json()) as { data: Array<{ targetId: number; imageUrl: string }> };
      for (const t of j.data ?? []) map[t.targetId] = t.imageUrl;
    }
  } catch {
    // ignore
  }
  for (const id of userIds) if (!(id in map)) map[id] = null;
  return map;
}

async function fetchUserNames(
  userIds: number[],
): Promise<Record<number, { name: string; displayName: string }>> {
  const map: Record<number, { name: string; displayName: string }> = {};
  if (userIds.length === 0) return map;
  try {
    const r = await fetch("https://users.roblox.com/v1/users", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ userIds, excludeBannedUsers: false }),
    });
    if (r.ok) {
      const j = (await r.json()) as {
        data: Array<{ id: number; name: string; displayName: string }>;
      };
      for (const u of j.data ?? []) {
        map[u.id] = { name: u.name, displayName: u.displayName };
      }
    }
  } catch {
    // ignore
  }
  return map;
}

export const searchRobloxUser = createServerFn({ method: "POST" })
  .inputValidator(z.object({ username: z.string().min(1).max(50) }))
  .handler(async ({ data }) => {
    try {
      const lookup = await fetch("https://users.roblox.com/v1/usernames/users", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          usernames: [data.username],
          excludeBannedUsers: false,
        }),
      });
      if (!lookup.ok) return { user: null, error: `Roblox API ${lookup.status}` };
      const json = (await lookup.json()) as {
        data: Array<{ id: number; name: string; displayName: string }>;
      };
      const user = json.data?.[0];
      if (!user) return { user: null, error: "User not found" };

      const avatarMap = await fetchAvatarUrls([user.id]);
      const avatarUrl = avatarMap[user.id] ?? null;

      return {
        user: {
          id: user.id,
          name: user.name,
          displayName: user.displayName,
          avatarUrl,
        },
        error: null,
      };
    } catch (e) {
      return {
        user: null,
        error: e instanceof Error ? e.message : "Lookup failed",
      };
    }
  });

export const searchRobloxUsersByPrefix = createServerFn({ method: "POST" })
  .inputValidator(z.object({ keyword: z.string().min(1).max(50), limit: z.number().min(1).max(25).optional() }))
  .handler(async ({ data }) => {
    // Roblox's /v1/users/search endpoint now requires auth and returns 400
    // for unauthenticated clients. Fall back to the public exact-username
    // lookup, which works without auth.
    try {
      const r = await fetch("https://users.roblox.com/v1/usernames/users", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          usernames: [data.keyword],
          excludeBannedUsers: false,
        }),
      });
      if (!r.ok) return { users: [], error: `Roblox API ${r.status}` };
      const j = (await r.json()) as {
        data: Array<{ id: number; name: string; displayName: string }>;
      };
      const users = j.data ?? [];
      const avatars = await fetchAvatarUrls(users.map((u) => u.id));
      return {
        users: users.map((u) => ({
          id: u.id,
          name: u.name,
          displayName: u.displayName,
          avatarUrl: avatars[u.id] ?? null,
        })),
        error: users.length === 0 ? "No exact match" : null,
      };
    } catch (e) {
      return { users: [], error: e instanceof Error ? e.message : "Search failed" };
    }
  });

export const getRobloxFriends = createServerFn({ method: "POST" })
  .inputValidator(z.object({ userId: z.number().int().positive() }))
  .handler(async ({ data }) => {
    try {
      const r = await fetch(`https://friends.roblox.com/v1/users/${data.userId}/friends`);
      if (!r.ok) return { friends: [], count: 0, error: `Roblox API ${r.status}` };
      const j = (await r.json()) as {
        data: Array<{ id: number; name: string; displayName: string }>;
      };
      const friends = j.data ?? [];
      const ids = friends.map((f) => f.id);
      // Some friends endpoint responses omit name/displayName — enrich
      // any missing entries via the batched users lookup.
      const needNames = friends
        .filter((f) => !f.name || !f.displayName)
        .map((f) => f.id);
      const [avatars, names] = await Promise.all([
        fetchAvatarUrls(ids),
        needNames.length > 0
          ? fetchUserNames(needNames)
          : Promise.resolve({} as Record<number, { name: string; displayName: string }>),
      ]);
      return {
        friends: friends.map((f) => {
          const enriched = names[f.id];
          return {
            id: f.id,
            name: f.name || enriched?.name || `user${f.id}`,
            displayName: f.displayName || enriched?.displayName || f.name || `user${f.id}`,
            avatarUrl: avatars[f.id] ?? null,
          };
        }),
        count: friends.length,
        error: null,
      };
    } catch (e) {
      return { friends: [], count: 0, error: e instanceof Error ? e.message : "Friends fetch failed" };
    }
  });
