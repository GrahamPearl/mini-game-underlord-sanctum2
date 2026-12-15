/**
 * Underlord's Sanctum - Shared A* Grid Pathfinding Module
 * Designed for ./public/js/pathfinding.js (and compatible with Node.js server.js)
 *
 * Features:
 * - 4-directional grid A* solver with Manhattan/Euclidean heuristics
 * - Walkability checks against Solid Rock (0) and Dirt Walls (1)
 * - Dynamic traversal cost weighting for Locked Doors (Sappers break through faster)
 * - Universal export supporting both browser <script> globals and CommonJS require()
 */

(function (root, factory) {
    if (typeof module === 'object' && module.exports) {
        module.exports = factory();
    } else {
        root.DungeonPathfinder = factory();
    }
}(typeof self !== 'undefined' ? self : this, function () {
    'use strict';

    const DEFAULT_BLOCKED_TILES = new Set([0, 1]); // 0: SOLID_ROCK, 1: DIRT

    /**
     * Check whether grid cell (x, z) is within bounds and passable
     */
    function isWalkable(grid, x, z, blockedTiles = DEFAULT_BLOCKED_TILES) {
        if (!Array.isArray(grid) || grid.length === 0) return false;
        const rows = grid.length;
        const cols = grid[0].length;
        if (x < 0 || x >= cols || z < 0 || z >= rows) return false;
        return !blockedTiles.has(grid[z][x]);
    }

    /**
     * Calculate movement step cost into (x, z), accounting for locked doors
     */
    function getTileTraversalCost(x, z, entities = [], role = 'Standard') {
        const door = entities.find(
            (e) => e.type === 'door' && e.locked && e.x === x && e.z === z
        );
        if (!door) return 1;
        // Sappers breach doors rapidly; other units incur a heavy path penalty
        return role === 'Sapper' ? 3 : 10;
    }

    /**
     * Compute shortest path from (startX, startZ) to (goalX, goalZ) via A*
     * Returns an array of { x, z } waypoints (excluding the starting tile)
     */
    function findPath(grid, startX, startZ, goalX, goalZ, options = {}) {
        const {
            entities = [],
            role = 'Standard',
            blockedTiles = DEFAULT_BLOCKED_TILES,
            maxIterations = 2500
        } = options;

        if (!isWalkable(grid, goalX, goalZ, blockedTiles)) {
            return [];
        }
        if (startX === goalX && startZ === goalZ) {
            return [];
        }

        const heuristic = (ax, az, bx, bz) => Math.abs(bx - ax) + Math.abs(bz - az);

        const openSet = [
            {
                x: startX,
                z: startZ,
                g: 0,
                f: heuristic(startX, startZ, goalX, goalZ),
                parent: null
            }
        ];

        const closedSet = new Set();
        const openMap = new Map();
        openMap.set(`${startX},${startZ}`, openSet[0]);

        const directions = [
            { dx: 1, dz: 0 },
            { dx: -1, dz: 0 },
            { dx: 0, dz: 1 },
            { dx: 0, dz: -1 }
        ];

        let iterations = 0;

        while (openSet.length > 0 && iterations < maxIterations) {
            iterations++;

            // Pop node with lowest f-score
            openSet.sort((a, b) => a.f - b.f);
            const current = openSet.shift();
            const currentKey = `${current.x},${current.z}`;
            openMap.delete(currentKey);

            if (current.x === goalX && current.z === goalZ) {
                const path = [];
                let cursor = current;
                while (cursor && cursor.parent) {
                    path.unshift({ x: cursor.x, z: cursor.z });
                    cursor = cursor.parent;
                }
                return path;
            }

            closedSet.add(currentKey);

            for (const dir of directions) {
                const nx = current.x + dir.dx;
                const nz = current.z + dir.dz;
                const neighborKey = `${nx},${nz}`;

                if (closedSet.has(neighborKey) || !isWalkable(grid, nx, nz, blockedTiles)) {
                    continue;
                }

                const stepCost = getTileTraversalCost(nx, nz, entities, role);
                const tentativeG = current.g + stepCost;
                const existing = openMap.get(neighborKey);

                if (!existing) {
                    const node = {
                        x: nx,
                        z: nz,
                        g: tentativeG,
                        f: tentativeG + heuristic(nx, nz, goalX, goalZ),
                        parent: current
                    };
                    openSet.push(node);
                    openMap.set(neighborKey, node);
                } else if (tentativeG < existing.g) {
                    existing.g = tentativeG;
                    existing.f = tentativeG + heuristic(nx, nz, goalX, goalZ);
                    existing.parent = current;
                }
            }
        }

        return [];
    }

    return {
        isWalkable,
        getTileTraversalCost,
        findPath
    };
}));