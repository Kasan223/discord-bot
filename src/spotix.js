// src/spotix.js
// Wrapper ringan buat Spotix REST API

import fetch from 'node-fetch';

const BASE = process.env.SPOTIX_BASE_URL || 'https://spotix-zeta.vercel.app';

/**
 * Search tracks by keyword
 * @param {string} query
 * @param {number} limit
 * @returns {Promise<Array>}
 */
export async function searchTracks(query, limit = 5) {
  const url = `${BASE}/api/search?q=${encodeURIComponent(query)}&type=tracks&limit=${limit}`;
  const res = await fetch(url);
  if (!res.ok) throw new Error(`Spotix search error: ${res.status}`);
  const json = await res.json();
  if (!json.status) throw new Error(json.message || 'Search failed');
  return json.data || [];
}

/**
 * Get MP3 download URL from a Spotify track URL
 * @param {string} spotifyUrl
 * @returns {Promise<{download_url: string, title: string, artist: string, thumbnail: string, dl_source: string}>}
 */
export async function getDownloadUrl(spotifyUrl) {
  const url = `${BASE}/api/download?url=${encodeURIComponent(spotifyUrl)}`;
  const res = await fetch(url);
  const json = await res.json();
  if (!json.status) throw new Error(json.message || 'Download resolve failed');
  return json;
}

/**
 * Get track detail by ID or URL
 * @param {string} idOrUrl
 * @returns {Promise<Object>}
 */
export async function getTrack(idOrUrl) {
  const url = `${BASE}/api/track?id=${encodeURIComponent(idOrUrl)}`;
  const res = await fetch(url);
  const json = await res.json();
  if (!json.status) throw new Error(json.message || 'Track not found');
  return json.data;
}

/**
 * Format milliseconds ke string "M:SS"
 */
export function formatDuration(ms) {
  const totalSec = Math.floor(ms / 1000);
  const min = Math.floor(totalSec / 60);
  const sec = totalSec % 60;
  return `${min}:${sec.toString().padStart(2, '0')}`;
}

/**
 * Detect apakah input adalah Spotify URL
 */
export function isSpotifyUrl(input) {
  return /open\.spotify\.com\/(track|playlist|album)\//.test(input);
}
