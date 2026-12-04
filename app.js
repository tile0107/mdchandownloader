let foundMedia = [];
let downloadCount = 0;

// Lista publicznych instancji Cobalt API (v10) z włączonym CORS
const PUBLIC_COBALT_INSTANCES = [
  'https://cobalt-api.kwiatekmiki.com',
  'https://cobalt-backend.canine.tools',
  'https://api.cobalt.best',
  'https://co.wuk.sh'
];

const urlsInput = document.getElementById('urls');
const resultsDiv = document.getElementById('results');
const speechBubble = document.getElementById('mascot-speech');
const mascotAvatar = document.getElementById('mascot-avatar');
const eyesNormal = document.getElementById('eyes-normal');
const eyesHappy = document.getElementById('eyes-happy');
const statsCounter = document.getElementById('stats-counter');
const cobaltModeSelect = document.getElementById('cobalt-mode');
const customUrlInput = document.getElementById('custom-cobalt-url');
const customKeyInput = document.getElementById('custom-cobalt-key');
const settingsDrawer = document.getElementById('settings-drawer');

// Wczytanie zapisanych ustawień instancji z localStorage
customUrlInput.value = localStorage.getItem('md_cobalt_url') || '';
customKeyInput.value = localStorage.getItem('md_cobalt_key') || '';

customUrlInput.addEventListener('change', () => {
  localStorage.setItem('md_cobalt_url', customUrlInput.value.trim());
});
customKeyInput.addEventListener('change', () => {
  localStorage.setItem('md_cobalt_key', customKeyInput.value.trim());
});

document.getElementById('btn-toggle-settings').addEventListener('click', () => {
  const isHidden = settingsDrawer.style.display === 'none';
  settingsDrawer.style.display = isHidden ? 'block' : 'none';
});

const idleQuotes = [
  "FXTwitter i Cobalt w pełnej gotowości, Senpai~",
  "TikTok, Reelsy, Shorts, Reddit — dawaj wszystko!",
  "Zero reklam, zero śledzenia, czysta lokalna robota.",
  "Jak jedna instancja Cobalt marudzi, przełączam na następną!"
];

function setMascotMood(mood, text) {
  speechBubble.textContent = text;
  mascotAvatar.classList.remove('mascot-bounce');
  void mascotAvatar.offsetWidth;
  mascotAvatar.classList.add('mascot-bounce');

  if (mood === 'happy') {
    eyesNormal.style.display = 'none';
    eyesHappy.style.display = 'block';
  } else {
    eyesNormal.style.display = 'block';
    eyesHappy.style.display = 'none';
  }
}

mascotAvatar.addEventListener('click', () => {
  const quote = idleQuotes[Math.floor(Math.random() * idleQuotes.length)];
  setMascotMood('happy', quote);
});

document.getElementById('btn-fetch').addEventListener('click', processLinks);
document.getElementById('btn-download-all').addEventListener('click', downloadAll);
document.getElementById('btn-clear').addEventListener('click', () => {
  urlsInput.value = '';
  resultsDiv.innerHTML = '';
  foundMedia = [];
  setMascotMood('normal', 'Wyczyszczone! Czekam na nową dostawę~');
});

function truncateWords(text, maxWords = 8, maxChars = 65) {
  if (!text) return 'Brak opisu';
  const clean = text.replace(/\s+/g, ' ').trim();
  const words = clean.split(' ');
  let short = words.slice(0, maxWords).join(' ');
  const wasTrimmedByWords = words.length > maxWords;

  if (short.length > maxChars) {
    short = short.slice(0, maxChars).trim();
    return `${short}...`;
  }
  return wasTrimmedByWords ? `${short}...` : short;
}

function detectPlatform(urlStr) {
  try {
    const u = new URL(urlStr.trim());
    const host = u.hostname.replace(/^www\./, '').toLowerCase();

    if (host === 'x.com' || host === 'twitter.com' || host.endsWith('.twitter.com')) {
      const match = u.pathname.match(/\/([^/]+)\/status\/(\d+)/);
      if (match) return { engine: 'twitter', name: 'X / Twitter', path: `${match[1]}/status/${match[2]}` };
    }
    if (host.includes('tiktok.com')) return { engine: 'cobalt', name: 'TikTok' };
    if (host.includes('instagram.com')) return { engine: 'cobalt', name: 'Instagram' };
    if (host.includes('youtube.com') || host === 'youtu.be') return { engine: 'cobalt', name: 'YouTube' };
    if (host.includes('reddit.com') || host === 'redd.it') return { engine: 'cobalt', name: 'Reddit' };
    if (host.includes('pinterest.')) return { engine: 'cobalt', name: 'Pinterest' };
    if (host.includes('vimeo.com')) return { engine: 'cobalt', name: 'Vimeo' };
    if (host.includes('soundcloud.com')) return { engine: 'cobalt', name: 'SoundCloud' };

    return { engine: 'cobalt', name: host };
  } catch (e) {
    return null;
  }
}

// --- SILNIK 1: FXTwitter + VXTwitter ---
async function fetchTwitterMedia(path) {
  try {
    const res = await fetch(`https://api.fxtwitter.com/${path}`);
    if (res.ok) {
      const data = await res.json();
      const videos = data?.tweet?.media?.videos;
      if (videos && videos.length > 0) {
        return videos.map((v, idx) => ({
          engine: 'FX',
          platform: 'X / Twitter',
          title: `@${data.tweet.author.screen_name} (${v.width}x${v.height})`,
          desc: data.tweet.text || 'Wideo z X',
          url: v.url,
          filename: `${data.tweet.author.screen_name}_${data.tweet.id}_${idx + 1}.mp4`
        }));
      }
    }
  } catch (e) {}

  const resVx = await fetch(`https://api.vxtwitter.com/${path}`);
  if (!resVx.ok) throw new Error('Twitter API error');
  const dataVx = await resVx.json();
  const media = (dataVx.media_extended || []).filter(m => m.type === 'video' || m.type === 'gif');

  if (media.length === 0) return [];

  return media.map((m, idx) => ({
    engine: 'VX',
    platform: 'X / Twitter',
    title: `@${dataVx.user_screen_name} (${m.size ? `${m.size.width}x${m.size.height}` : 'MP4'})`,
    desc: dataVx.text || 'Wideo z X',
    url: m.url,
    filename: `${dataVx.user_screen_name}_${dataVx.tweetID}_${idx + 1}.mp4`
  }));
}

// --- SILNIK 2: COBALT API (v10) ---
async function fetchCobaltMedia(targetUrl, platformName) {
  const mode = cobaltModeSelect.value;
  const customUrl = customUrlInput.value.trim().replace(/\/$/, '');
  const customKey = customKeyInput.value.trim();

  const instances = customUrl ? [customUrl] : PUBLIC_COBALT_INSTANCES;
  const payload = {
    url: targetUrl,
    videoQuality: '1080',
    downloadMode: mode,
    filenameStyle: 'pretty'
  };

  let lastError = 'Brak odpowiedzi z instancji Cobalt';

  for (const baseUrl of instances) {
    try {
      const headers = {
        'Accept': 'application/json',
        'Content-Type': 'application/json'
      };
      if (customKey) {
        headers['Authorization'] = customKey.startsWith('Api-Key') ? customKey : `Api-Key ${customKey}`;
      }

      const res = await fetch(`${baseUrl}/`, {
        method: 'POST',
        headers,
        body: JSON.stringify(payload)
      });

      const data = await res.json();

      if (data.status === 'error') {
        lastError = data.error?.code || 'Błąd przetwarzania linku w Cobalt';
        continue;
      }

      if ((data.status === 'redirect' || data.status === 'tunnel') && data.url) {
        const ext = mode === 'audio' ? 'mp3' : 'mp4';
        const fallbackName = `${platformName.toLowerCase().replace(/[^a-z0-9]/g, '')}_${Date.now()}.${ext}`;
        return [{
          engine: 'Cobalt',
          platform: platformName,
          title: `${platformName} (${mode === 'audio' ? 'Audio MP3' : 'Wideo MP4'})`,
          desc: data.filename || targetUrl,
          url: data.url,
          filename: data.filename || fallbackName
        }];
      }

      if (data.status === 'picker' && Array.isArray(data.picker)) {
        const items = data.picker
          .filter(item => item.url)
          .map((item, idx) => ({
            engine: 'Cobalt',
            platform: platformName,
            title: `${platformName} #${idx + 1} (${item.type || 'media'})`,
            desc: targetUrl,
            url: item.url,
            filename: `${platformName.toLowerCase()}_${Date.now()}_${idx + 1}.${item.type === 'photo' ? 'jpg' : 'mp4'}`
          }));
        if (items.length > 0) return items;
      }
    } catch (e) {
      lastError = e.message;
    }
  }

  throw new Error(lastError);
}

// --- PRZETWARZANIE LISTY ---
async function processLinks() {
  const lines = urlsInput.value.split('\n').map(l => l.trim()).filter(Boolean);
  resultsDiv.innerHTML = '';
  foundMedia = [];

  if (lines.length === 0) {
    setMascotMood('normal', 'Hej, pole jest puste! Wklej najpierw link.');
    return;
  }

  setMascotMood('normal', `Analizuję ${lines.length} link(ów)...`);

  for (const line of lines) {
    const detected = detectPlatform(line);
    const card = document.createElement('div');
    card.className = 'card';

    if (!detected) {
      card.innerHTML = `<div class="info error">Nieprawidłowy adres URL: ${line}</div>`;
      resultsDiv.appendChild(card);
      continue;
    }

    card.innerHTML = `<div class="info">Łączę z silnikiem <b>${detected.engine.toUpperCase()}</b> dla [${detected.name}]...</div>`;
    resultsDiv.appendChild(card);

    try {
      const items = detected.engine === 'twitter'
        ? await fetchTwitterMedia(detected.path)
        : await fetchCobaltMedia(line, detected.name);

      if (!items || items.length === 0) {
        card.innerHTML = `<div class="info error">Nie znaleziono multimediów pod tym linkiem: ${line}</div>`;
        continue;
      }

      items.forEach((item, idx) => {
        const itemCard = idx === 0 ? card : document.createElement('div');
        itemCard.className = 'card';

        const infoDiv = document.createElement('div');
        infoDiv.className = 'info';

        const tagClass = item.engine === 'Cobalt' ? 'platform-tag cobalt' : 'platform-tag';
        infoDiv.innerHTML = `
          <div class="author">
            <span class="${tagClass}">${item.engine}</span>
            <span></span>
          </div>
          <div class="text"></div>
        `;
        infoDiv.querySelector('.author span:last-child').textContent = item.title;
        infoDiv.querySelector('.text').textContent = truncateWords(item.desc, 8, 65);

        const btnGroup = document.createElement('div');
        btnGroup.className = 'btn-group';

        const playLink = document.createElement('a');
        playLink.className = 'play-btn';
        playLink.href = item.url;
        playLink.target = '_blank';
        playLink.rel = 'noopener noreferrer';
        playLink.referrerPolicy = 'no-referrer';
        playLink.textContent = 'Odtwórz';

        const dlBtn = document.createElement('button');
        dlBtn.type = 'button';
        dlBtn.className = 'dl-direct-btn';
        dlBtn.textContent = 'Pobierz';
        dlBtn.addEventListener('click', () => directDownload(item.url, item.filename, dlBtn));

        btnGroup.appendChild(playLink);
        btnGroup.appendChild(dlBtn);

        itemCard.innerHTML = '';
        itemCard.appendChild(infoDiv);
        itemCard.appendChild(btnGroup);

        foundMedia.push({ url: item.url, filename: item.filename, btn: dlBtn });

        if (idx > 0) resultsDiv.appendChild(itemCard);
      });
    } catch (err) {
      card.innerHTML = `<div class="info error">Błąd [${detected.name}]: ${err.message}</div>`;
    }
  }

  if (foundMedia.length > 0) {
    setMascotMood('happy', `Gotowe! Mam ${foundMedia.length} plik(ów) do zgarnięcia~`);
  } else {
    setMascotMood('normal', 'Nic nie wpadło... Sprawdź link albo instancję Cobalt w ustawieniach.');
  }
}

async function directDownload(url, filename, btnElement) {
  const originalText = btnElement ? btnElement.textContent : 'Pobierz';
  if (btnElement) {
    btnElement.disabled = true;
    btnElement.textContent = 'Pobieranie...';
  }
  setMascotMood('normal', `Zasysam ${filename}...`);

  try {
    const response = await fetch(url, { referrerPolicy: 'no-referrer' });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);

    const blob = await response.blob();
    const blobUrl = URL.createObjectURL(blob);

    const a = document.createElement('a');
    a.href = blobUrl;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();

    downloadCount++;
    statsCounter.innerHTML = `Pobrano w sesji: <b>${downloadCount}</b>`;
    setMascotMood('happy', 'Zapisane na dysku! Lecimy dalej~');

    setTimeout(() => URL.revokeObjectURL(blobUrl), 5000);
  } catch (err) {
    setMascotMood('happy', 'Przekierowuję strumień prosto do pobierania przeglądarki!');
    window.open(url, '_blank', 'noopener,noreferrer');
  } finally {
    if (btnElement) {
      btnElement.disabled = false;
      btnElement.textContent = originalText;
    }
  }
}

async function downloadAll() {
  if (foundMedia.length === 0) {
    await processLinks();
  }
  if (foundMedia.length === 0) return;

  setMascotMood('happy', `Odpalam masowe pobieranie (${foundMedia.length} szt.)!`);
  for (const item of foundMedia) {
    await directDownload(item.url, item.filename, item.btn);
    await new Promise(r => setTimeout(r, 600));
  }
}
