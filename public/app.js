const API_BASE = ""; // En producción, la interfaz puede servirse desde el mismo dominio del Worker.

const statusEl = document.querySelector("#api-status");
const channelsEl = document.querySelector("#channels");
const refreshButton = document.querySelector("#refresh-button");

async function loadChannels() {
  statusEl.textContent = "Consultando API…";
  channelsEl.innerHTML = '<p class="empty">Cargando canales…</p>';

  try {
    const response = await fetch(`${API_BASE}/api/channels`);
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    const data = await response.json();
    statusEl.textContent = "API conectada";
    renderChannels(data.channels || []);
  } catch (error) {
    statusEl.textContent = "API no disponible";
    channelsEl.innerHTML = '<p class="empty">No se pudo consultar la biblioteca. Verifica que el Worker esté desplegado y que D1 esté configurada.</p>';
  }
}

function renderChannels(channels) {
  if (!channels.length) {
    channelsEl.innerHTML = '<p class="empty">Todavía no hay canales. En el siguiente paso conectaremos la búsqueda y el registro de canales.</p>';
    return;
  }

  channelsEl.replaceChildren();
  for (const channel of channels) {
    const button = document.createElement("button");
    button.className = "channel";
    button.type = "button";

    const image = document.createElement("img");
    image.alt = "";
    image.src = channel.thumbnail_url || "";
    image.loading = "lazy";

    const copy = document.createElement("span");
    const title = document.createElement("strong");
    title.textContent = channel.title;
    const category = document.createElement("small");
    category.textContent = channel.category || "Canal de YouTube";
    copy.append(title, category);
    button.append(image, copy);
    button.addEventListener("click", () => {
      document.querySelector("#now-playing").textContent = channel.title;
      document.querySelector("#player-help").textContent =
        "En la siguiente fase añadiremos la selección de videos y el reproductor oficial de YouTube.";
    });
    channelsEl.append(button);
  }
}

refreshButton.addEventListener("click", loadChannels);
loadChannels();
