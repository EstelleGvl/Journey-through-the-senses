function createModernMap({viewport, stage, data, authors, stops, active, select, restore}) {
  const element = document.getElementById('modernMap');
  const status = document.getElementById('modernStatus');
  const historicalButton = document.getElementById('showHistoric');
  const modernButton = document.getElementById('showModern');
  const title = document.getElementById('mapTitle');
  const note = document.getElementById('mapNote');
  const historicalNote = note.innerHTML;
  const locations = new Map([['murano', [45.457, 12.354]]]);
  const center = [45.438, 12.343];
  let map, pins, pending;
  let showing = false;

  function message(text) {
    status.textContent = text;
    status.hidden = !text;
  }

  function refresh() {
    if (!showing || !pins) return;
    pins.clearLayers();
    const visibleStops = stops();
    for (const stop of visibleStops) {
      const position = locations.get(stop.p);
      if (!position) continue;
      const author = authors[stop.a];
      const number = data.stops.filter(item => item.a === stop.a).indexOf(stop) + 1;
      const colocated = visibleStops.filter(item => item.p === stop.p);
      const offset = (colocated.indexOf(stop) - (colocated.length - 1) / 2) * 17;
      const icon = L.divIcon({
        className: 'modern-pin' + (stop === active() ? ' selected' : ''),
        html: String(number), iconSize: [25, 25], iconAnchor: [12.5 - offset, 12.5]
      });
      const label = author.name + ' · ' + data.places[stop.p].label;
      const pin = L.marker(position, {icon, title: label, alt: label, riseOnHover: true,
        zIndexOffset: stop === active() ? 1000 : 0}).addTo(pins);
      pin.getElement().style.backgroundColor = author.colour;
      pin.on('click', () => select(stop));
    }
  }

  function focus(stop) {
    if (!showing) return false;
    if (!map || pending) return true;
    const position = stop && locations.get(stop.p);
    message(stop && !position ? data.places[stop.p].label + ' has no verified modern point.' : '');
    if (position) map.setView(position, Math.max(map.getZoom(), stop.p === 'murano' ? 15 : 16));
    refresh();
    return true;
  }

  historicalButton.onclick = () => {
    showing = false;
    viewport.classList.remove('modern-view');
    stage.hidden = false;
    element.hidden = true;
    message('');
    title.textContent = data.mapTitle;
    note.innerHTML = historicalNote;
    historicalButton.setAttribute('aria-pressed', 'true');

    modernButton.setAttribute('aria-pressed', 'false');
    restore();
  };

  modernButton.onclick = async () => {
    if (showing && status.hidden) return;
    showing = true;
    stage.hidden = true;
    element.hidden = false;
    viewport.classList.add('modern-view');
    title.textContent = 'Venice today';
    note.textContent = 'Modern landmark locations. Murano is marked at island scale.';
    historicalButton.setAttribute('aria-pressed', 'false');
    modernButton.setAttribute('aria-pressed', 'true');
    try {
      if (!window.L) throw new Error('Leaflet unavailable');
      if (!map) {
        map = L.map(element).setView(center, 14);
        L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
          maxZoom: 19, attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap contributors</a>'
        }).addTo(map);
        pins = L.layerGroup().addTo(map);
      }
      map.invalidateSize();
      if (!pending) {
        pending = fetch('pilgrimage-sites.geojson').then(response => {
          if (!response.ok) throw new Error('Site coordinates unavailable');
          return response.json();
        }).then(layer => {
          for (const feature of layer.features) {
            const [lon, lat] = feature.geometry.coordinates;
            locations.set(feature.properties.id, [lat, lon]);
          }
        });
      }
      const loading = pending;
      await loading;
      pending = null;
      if (showing) focus(active());
    } catch {
      pending = null;
      if (showing) message('The modern map or its site coordinates could not load. Switch back to the historical map or retry.');
    }
  };

  return {refresh, focus, visible: () => showing};
}
