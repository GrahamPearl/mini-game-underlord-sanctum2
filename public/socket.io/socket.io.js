/**
 * Underlord's Sanctum - Offline Socket.IO Client Shim
 * Save as: ./public/socket.io/socket.io.js
 *
 * Note: When running `node server.js`, Express + Socket.IO intercepts
 * `/socket.io/socket.io.js` and serves the real WebSocket client automatically.
 * This file only runs if you open `public/index.html` directly without `server.js`,
 * preventing 404 console errors and routing calls to `OfflineEngine` if loaded.
 */

(function (global) {
    'use strict';

    if (typeof global.io === 'function') return;

    function createOfflineSocket() {
        const listeners = new Map();

        const trigger = (event, payload) => {
            const fns = listeners.get(event) || [];
            fns.forEach((fn) => {
                try {
                    fn(payload);
                } catch (err) {
                    console.error('[OfflineSocket] Listener error:', err);
                }
            });
        };

        const socket = {
            id: 'offline_local_socket',
            connected: false,

            on(event, fn) {
                if (!listeners.has(event)) listeners.set(event, []);
                listeners.get(event).push(fn);
                return socket;
            },

            off(event, fn) {
                if (!listeners.has(event)) return socket;
                if (!fn) {
                    listeners.delete(event);
                } else {
                    listeners.set(
                        event,
                        listeners.get(event).filter((f) => f !== fn)
                    );
                }
                return socket;
            },

            emit(event, payload) {
                if (!global.OfflineEngine) return socket;

                if (event === 'publish_dungeon' && payload) {
                    const peers = global.OfflineEngine.publishLocalSnapshot(payload);
                    setTimeout(() => trigger('world_lobby_update', peers), 10);
                } else if (event === 'request_dungeon_snapshot' && payload) {
                    const snap = global.OfflineEngine.getSnapshot(payload.targetKeeperId);
                    if (snap) {
                        setTimeout(() => trigger('dungeon_snapshot_loaded', snap), 10);
                    } else {
                        setTimeout(() => trigger('raid_error', { message: 'Offline snapshot not found.' }), 10);
                    }
                }
                return socket;
            },

            disconnect() {
                socket.connected = false;
                trigger('disconnect', 'io client disconnect');
                return socket;
            }
        };

        // Populate initial offline snapshots into the World Map after listeners attach
        setTimeout(() => {
            if (global.OfflineEngine) {
                const selfId = localStorage.getItem('dk_keeper_id') || '';
                const peers = global.OfflineEngine.getLobbySummaries(selfId);
                trigger('world_lobby_update', peers);
            }
        }, 50);

        return socket;
    }

    global.io = function () {
        return createOfflineSocket();
    };
}(typeof window !== 'undefined' ? window : this));