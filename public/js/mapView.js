export function createMapView({ onSelectIssue, onPickCoordinate }) {
  let map = null;
  let markersLayer = null;
  let pickerMarker = null;
  let pickingActive = false;
  const markersById = new Map();

  function init(city) {
    if (map || typeof window.L === 'undefined') {
      return;
    }

    map = window.L.map('map', { zoomControl: true }).setView(
      [city.lat, city.lng],
      city.zoom
    );

    window.L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19,
      attribution:
        '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
    }).addTo(map);

    markersLayer = window.L.layerGroup().addTo(map);

    map.on('click', (event) => {
      if (!pickingActive) return;
      const lat = Number(event.latlng.lat.toFixed(6));
      const lng = Number(event.latlng.lng.toFixed(6));
      setPickerPin(lat, lng);
      stopPicking();
      onPickCoordinate({ lat, lng });
    });
  }

  function setPickerPin(lat, lng) {
    if (!map) return;
    if (pickerMarker) {
      pickerMarker.setLatLng([lat, lng]);
    } else {
      pickerMarker = window.L.circleMarker([lat, lng], {
        radius: 9,
        color: '#0f766e',
        fillColor: '#14b8a6',
        fillOpacity: 0.7,
        weight: 3,
      }).addTo(map);
    }
  }

  function clearPickerPin() {
    if (map && pickerMarker) {
      map.removeLayer(pickerMarker);
      pickerMarker = null;
    }
  }

  function startPicking() {
    pickingActive = true;
    const banner = document.getElementById('map-picker-banner');
    if (banner) banner.hidden = false;
    const mapEl = document.getElementById('map');
    if (mapEl) mapEl.style.cursor = 'crosshair';
  }

  function stopPicking() {
    pickingActive = false;
    const banner = document.getElementById('map-picker-banner');
    if (banner) banner.hidden = true;
    const mapEl = document.getElementById('map');
    if (mapEl) mapEl.style.cursor = '';
  }

  function renderMarkers(issues, selectedIssueId) {
    if (!map || !markersLayer) return;
    markersLayer.clearLayers();
    markersById.clear();

    for (const issue of issues) {
      const icon = window.L.divIcon({
        className: 'cp-marker-wrapper',
        html: `<div class="cp-marker cp-marker--${issue.status}"></div>`,
        iconSize: [24, 24],
        iconAnchor: [12, 24],
      });

      const marker = window.L.marker([issue.latitude, issue.longitude], { icon });

      const tooltipEl = document.createElement('div');
      const strong = document.createElement('strong');
      strong.textContent = issue.title;
      const meta = document.createElement('div');
      meta.textContent = `${issue.neighborhood} • ${issue.status.replace('_', ' ')}`;
      tooltipEl.append(strong, meta);

      marker.bindTooltip(tooltipEl, { direction: 'top', offset: [0, -18] });
      marker.on('click', () => onSelectIssue(issue.id));
      marker.addTo(markersLayer);
      markersById.set(issue.id, marker);

      if (issue.id === selectedIssueId) {
        marker.openTooltip();
      }
    }
  }

  function focusIssue(issue) {
    if (!map || !issue) return;
    map.flyTo([issue.latitude, issue.longitude], Math.max(map.getZoom(), 15), {
      duration: 0.45,
    });
    const marker = markersById.get(issue.id);
    if (marker) {
      marker.openTooltip();
    }
  }

  function invalidateSize() {
    if (map) {
      setTimeout(() => map.invalidateSize(), 50);
    }
  }

  return {
    init,
    renderMarkers,
    focusIssue,
    startPicking,
    stopPicking,
    clearPickerPin,
    invalidateSize,
  };
}
