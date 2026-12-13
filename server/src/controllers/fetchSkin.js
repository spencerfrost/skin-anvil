const DASHED_UUID =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const PLAIN_UUID = /^[0-9a-f]{32}$/i;

const PLAYER_TIMEOUT = 3000;
const SKIN_TIMEOUT = 8000;

// The skin service answers unknown players with a default skin instead of an
// error, so Mojang is asked first. If Mojang can't say, the player is assumed
// to exist, so an outage there doesn't stop lookups.
async function isUnknownPlayer(name) {
  const url = PLAIN_UUID.test(name)
    ? `https://sessionserver.mojang.com/session/minecraft/profile/${name}`
    : `https://api.mojang.com/users/profiles/minecraft/${name}`;
  try {
    const { status } = await fetch(url, {
      signal: AbortSignal.timeout(PLAYER_TIMEOUT),
    });
    // Unknown names get a 404, unknown UUIDs a 204
    return status === 404 || status === 204;
  } catch (error) {
    console.warn('Could not check the player with Mojang:', error.message);
    return false;
  }
}

export default async function fetchSkin(req, res) {
  // The skin service only accepts UUIDs without dashes
  const name = DASHED_UUID.test(req.params.name)
    ? req.params.name.replaceAll('-', '')
    : req.params.name;

  // Input validation
  if (!name || !/^[a-zA-Z0-9_]+$/.test(name) || name.length > 36) {
    return res.status(400).json({ error: 'Invalid username or UUID' });
  }

  if (await isUnknownPlayer(name)) {
    return res.status(404).json({ error: 'Player not found' });
  }

  try {
    const response = await fetch(`https://mineskin.eu/skin/${name}`, {
      headers: {
        'User-Agent': 'SkinAnvil/1.0',
      },
      // Also covers reading the body below
      signal: AbortSignal.timeout(SKIN_TIMEOUT),
    });

    if (response.status === 404) {
      return res.status(404).json({ error: 'Player not found' });
    }

    if (!response.ok) {
      throw new Error(`HTTP error! status: ${response.status}`);
    }

    const contentType = response.headers.get('content-type');

    // Validate content type
    if (!contentType || !contentType.includes('image/')) {
      throw new Error('Invalid content type received');
    }

    const data = await response.arrayBuffer();

    // Set secure headers
    res.setHeader(
      'Content-Security-Policy',
      "default-src 'none'; img-src 'self' data:; style-src 'self' 'unsafe-inline'"
    );
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Content-Type', contentType);

    const imgBuffer = Buffer.from(data);
    res.send(imgBuffer);
  } catch (error) {
    console.error('Failed to fetch skin:', error);
    if (error.name === 'TimeoutError') {
      return res.status(504).json({ error: 'The skin service timed out' });
    }
    res.status(502).json({ error: 'Failed to fetch skin' });
  }
}
