/**
 * Underlord's Sanctum - LAN Network & World Snapshot Sync Client
 * Designed for ./public/js/network.js
 *
 * Handles:
 * - Connecting to the Node.js Express + Socket.IO server over LAN
 * - Publishing local dungeon layouts & World Map biome coordinates
 * - Receiving live World Lobby updates (online peers + offline snapshots)
 * - Requesting target dungeon snapshots for invasion & reporting raid loot
 */

const LanNetwork = {
    socket: null,
    connected: false,

    /**
     * Initialize Socket.IO connection and bind server event listeners
     */
    connect(state, callbacks = {}) {
        if (typeof io === 'undefined') {
            this.updateBadge(false, 'Standalone Mode');
            return;
        }

        this.socket = io();

        this.socket.on('connect', () => {
            this.connected = true;
            this.updateBadge(true, 'LAN Connected');
            this.publishDungeon(state, true);
        });

        this.socket.on('disconnect', () => {
            this.connected = false;
            this.updateBadge(false, 'Offline Mode');
        });

        // Receive updated list of online Keepers & offline saved snapshots
        this.socket.on('world_lobby_update', (peers) => {
            state.worldPeers = Array.isArray(peers) ? peers : [];
            if (typeof callbacks.onLobbyUpdate === 'function') {
                callbacks.onLobbyUpdate(state.worldPeers);
            }
        });

        // Receive a neighboring Keeper's dungeon snapshot to invade
        this.socket.on('dungeon_snapshot_loaded', (snapshotDoc) => {
            if (typeof callbacks.onSnapshotLoaded === 'function') {
                callbacks.onSnapshotLoaded(snapshotDoc);
            }
        });

        // Real-time alert when another LAN player loads our dungeon for a raid
        this.socket.on('under_attack_alert', (alertData) => {
 window.SFX?.play('raided_alarm');
            if (typeof showToast === 'function') {
                showToast(`⚠️ ${alertData.message}`);
            }
            if (typeof addLog === 'function') {
                addLog(`🚨 ALERT: ${alertData.message}`, 'text-red-400 font-bold');
            }
        });

        // Defense report when a LAN invader finishes raiding our map
        this.socket.on('raid_defense_report', ({ stolenGold = 0, stolenDiamonds = 0, stolenExp = 0 }) => {
            if (typeof addLog === 'function') {
                addLog(
                    `🛡️ Defense Report: Raiders extracted ${stolenGold}g, ${stolenDiamonds}d, ${stolenExp}exp.`,
                    'text-orange-300'
                );
            }
        });

        this.socket.on('raid_error', ({ message }) => {
            if (typeof showToast === 'function') {
                showToast(message || 'LAN Raid Error');
            }
        });
    },

    /**
     * Publish current dungeon grid, entities, and World Map coordinates to server.js
     */
    publishDungeon(state, silent = false) {
        if (!this.socket || !this.connected) {
            if (!silent && typeof showToast === 'function') {
                showToast('Start server.js via Node to publish onto LAN!');
            }
            return;
        }

        this.socket.emit('publish_dungeon', {
            keeperId: state.keeperId,
            name: state.keeperName,
            biome: state.biome,
            wx: state.wx,
            wz: state.wz,
            grid: state.grid,
            entities: state.entities
        });

        if (!silent) {
            if (typeof showToast === 'function') {
                showToast('Dungeon snapshot published to LAN & Offline World Map!');
            }
            if (typeof addLog === 'function') {
                addLog('📡 Published dungeon snapshot to World Map.', 'text-emerald-300');
            }
        }
    },

    /**
     * Request a target Keeper's dungeon snapshot (works for both online & offline peers)
     */
    requestRaidTarget(targetKeeperId) {
        if (!this.socket || !this.connected) {
            if (typeof showToast === 'function') {
                showToast('Not connected to LAN server.');
            }
            return;
        }
        this.socket.emit('request_dungeon_snapshot', { targetKeeperId });
    },

    /**
     * Report extracted loot back to the server after completing a raid
     */
    reportRaidCompleted(targetKeeperId, loot) {
        if (!this.socket || !this.connected || !targetKeeperId) return;
        this.socket.emit('raid_completed', {
            targetKeeperId,
            stolenGold: loot.g || 0,
            stolenDiamonds: loot.d || 0,
            stolenExp: loot.exp || 0
        });
    },

    /**
     * Update the top HUD connection status indicator
     */
    updateBadge(isOnline, label) {
        const dot = document.getElementById('lan-status-dot');
        const txt = document.getElementById('lan-status-text');
        if (dot) {
            dot.className = `inline-block w-2 h-2 rounded-full ${isOnline ? 'bg-emerald-400' : 'bg-amber-500'}`;
        }
        if (txt) {
            txt.textContent = label;
        }
    }
};

window.LanNetwork = LanNetwork;