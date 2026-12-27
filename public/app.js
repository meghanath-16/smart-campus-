(() => {
  const PAGE_META = {
    overview: {
      title: 'Campus Overview',
      subtitle: 'Real-time snapshot of rooms, energy, maintenance, and mobility.',
    },
    rooms: {
      title: 'Smart Rooms & Labs',
      subtitle: 'Check slot availability and reserve spaces without double-booking.',
    },
    issues: {
      title: 'Maintenance & Helpdesk',
      subtitle: 'Report facility or IT issues and track resolution status.',
    },
    notices: {
      title: 'Notices & Announcements',
      subtitle: 'Broadcast campus updates, safety alerts, and upcoming events.',
    },
    sensors: {
      title: 'Energy & IoT Sensors',
      subtitle: 'Monitor temperature, occupancy, CO₂ levels, and power demand.',
    },
    transport: {
      title: 'Transport & Parking',
      subtitle: 'Track live lot capacity and electric shuttle ETAs.',
    },
  };

  const state = {
    activeTab: 'overview',
    today: new Date().toISOString().slice(0, 10),
    timeSlots: [],
    rooms: [],
    bookings: [],
    issues: [],
    notices: [],
    sensors: [],
    energyHistory: [],
    parking: [],
    shuttles: [],
    lastSensorUpdate: null,
  };

  const $ = (id) => document.getElementById(id);

  function escapeHtml(value) {
    return String(value ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function formatRelativeTime(iso) {
    if (!iso) return 'Just now';
    const diffMs = Date.now() - new Date(iso).getTime();
    const mins = Math.max(0, Math.round(diffMs / 60000));
    if (mins < 1) return 'Just now';
    if (mins < 60) return `${mins}m ago`;
    const hours = Math.round(mins / 60);
    if (hours < 24) return `${hours}h ago`;
    return `${Math.round(hours / 24)}d ago`;
  }

  function toast(message, type = 'info') {
    const el = document.createElement('div');
    el.className = `toast ${type}`;
    el.textContent = message;
    $('toastContainer').appendChild(el);
    setTimeout(() => el.remove(), 3400);
  }

  async function api(url, options = {}) {
    const res = await fetch(url, {
      headers: { 'Content-Type': 'application/json', ...(options.headers || {}) },
      ...options,
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw new Error(data.error || `Request failed (${res.status})`);
    }
    return data;
  }

  function statusBadgeClass(status) {
    if (status === 'Resolved' || status === 'On Time') return 'badge-green';
    if (status === 'In Progress' || status === 'Charging') return 'badge-amber';
    return 'badge-red';
  }

  function priorityBadgeClass(priority) {
    if (priority === 'High') return 'badge-red';
    if (priority === 'Medium') return 'badge-amber';
    return 'badge-slate';
  }

  function noticeBadgeClass(category) {
    if (category === 'Safety') return 'badge-red';
    if (category === 'Event') return 'badge-blue';
    if (category === 'Transport') return 'badge-teal';
    return 'badge-slate';
  }

  function switchTab(tab) {
    state.activeTab = tab;
    document.querySelectorAll('.nav-item').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.tab === tab);
    });
    document.querySelectorAll('.tab-panel').forEach((panel) => {
      panel.classList.toggle('active', panel.id === `tab-${tab}`);
    });
    const meta = PAGE_META[tab] || PAGE_META.overview;
    $('pageTitle').textContent = meta.title;
    $('pageSubtitle').textContent = meta.subtitle;
  }

  function renderEnergyChart() {
    const container = $('energyChart');
    const data = state.energyHistory;
    if (!data.length) {
      container.innerHTML = '<div class="empty-state">No energy readings yet.</div>';
      return;
    }
    const maxVal = Math.max(100, ...data.flatMap((d) => [d.gridKw, d.solarKw])) * 1.15;
    const width = 560;
    const height = 210;
    const padL = 40;
    const padB = 28;
    const padT = 14;
    const chartH = height - padB - padT;
    const chartW = width - padL - 12;
    const groupW = chartW / data.length;
    const barW = Math.min(24, groupW * 0.32);

    const gridLines = [0, 0.33, 0.66, 1].map((t) => {
      const y = padT + chartH * (1 - t);
      const val = Math.round(maxVal * t);
      return `
        <line x1="${padL}" y1="${y}" x2="${width - 8}" y2="${y}" stroke="#e2e8f0" stroke-dasharray="3 3" />
        <text x="${padL - 8}" y="${y + 4}" text-anchor="end" font-size="11" fill="#64748b">${val}</text>
      `;
    }).join('');

    const bars = data.map((d, i) => {
      const cx = padL + groupW * i + groupW / 2;
      const gH = (d.gridKw / maxVal) * chartH;
      const sH = (d.solarKw / maxVal) * chartH;
      return `
        <rect x="${cx - barW - 2}" y="${padT + chartH - gH}" width="${barW}" height="${gH}" rx="4" fill="#2563eb">
          <title>${escapeHtml(d.label)} Grid: ${d.gridKw} kW</title>
        </rect>
        <rect x="${cx + 2}" y="${padT + chartH - sH}" width="${barW}" height="${sH}" rx="4" fill="#0d9488">
          <title>${escapeHtml(d.label)} Solar: ${d.solarKw} kW</title>
        </rect>
        <text x="${cx}" y="${height - 8}" text-anchor="middle" font-size="11" fill="#64748b">${escapeHtml(d.label)}</text>
      `;
    }).join('');

    container.innerHTML = `
      <svg viewBox="0 0 ${width} ${height}" width="100%" height="${height}" role="img" aria-label="Power demand versus solar generation chart">
        ${gridLines}
        ${bars}
      </svg>
    `;
  }

  function renderOverview(overview) {
    const m = overview.metrics;
    const badge = $('navOpenIssuesBadge');
    badge.textContent = m.openIssues;
    badge.hidden = m.openIssues === 0;

    $('kpiGrid').innerHTML = `
      <div class="kpi-card">
        <div class="kpi-label">Active Bookings</div>
        <div class="kpi-value">${m.activeBookings}</div>
        <div class="kpi-meta">${m.totalRooms} smart rooms available today</div>
      </div>
      <div class="kpi-card">
        <div class="kpi-label">Power Load</div>
        <div class="kpi-value">${m.totalPowerKw} kW</div>
        <div class="kpi-meta good">${m.solarSharePct}% offset by solar (${m.totalSolarKw} kW)</div>
      </div>
      <div class="kpi-card">
        <div class="kpi-label">Open Tickets</div>
        <div class="kpi-value">${m.openIssues}</div>
        <div class="kpi-meta ${m.openIssues > 2 ? 'warn' : ''}">${m.totalIssues} total maintenance logs</div>
      </div>
      <div class="kpi-card">
        <div class="kpi-label">Open Parking</div>
        <div class="kpi-value">${m.parkingAvailable}</div>
        <div class="kpi-meta">${m.parkingTotal} total bays · ${m.avgOccupancy}% avg building load</div>
      </div>
    `;

    renderEnergyChart();

    $('overviewNotices').innerHTML = overview.recentNotices.length
      ? overview.recentNotices.map((n) => `
          <div class="list-item">
            <div class="list-item-top">
              <h3>${n.pinned ? '📌 ' : ''}${escapeHtml(n.title)}</h3>
              <span class="badge ${noticeBadgeClass(n.category)}">${escapeHtml(n.category)}</span>
            </div>
            <p>${escapeHtml(n.body)}</p>
            <div class="meta-row">
              <span>${escapeHtml(n.author)}</span>
              <span>·</span>
              <span>${formatRelativeTime(n.createdAt)}</span>
            </div>
          </div>
        `).join('')
      : '<div class="empty-state">No announcements posted yet.</div>';

    $('overviewSensors').innerHTML = overview.sensors.map((s) => {
      const fillClass = s.occupancyPct >= 80 ? 'red' : s.occupancyPct >= 60 ? 'amber' : 'teal';
      return `
        <div class="sensor-row">
          <div class="sensor-row-head">
            <strong>${escapeHtml(s.building)}</strong>
            <span class="muted">${s.occupancyPct}% · ${s.tempC}°C · ${s.co2Ppm} ppm CO₂</span>
          </div>
          <div class="progress-track">
            <div class="progress-fill ${fillClass}" style="width:${s.occupancyPct}%"></div>
          </div>
        </div>
      `;
    }).join('');

    $('overviewIssues').innerHTML = overview.recentIssues.length
      ? overview.recentIssues.map((i) => `
          <div class="list-item">
            <div class="list-item-top">
              <h3>${escapeHtml(i.title)}</h3>
              <span class="badge ${statusBadgeClass(i.status)}">${escapeHtml(i.status)}</span>
            </div>
            <div class="meta-row">
              <span>${escapeHtml(i.location)}</span>
              <span>·</span>
              <span class="badge ${priorityBadgeClass(i.priority)}">${escapeHtml(i.priority)}</span>
            </div>
          </div>
        `).join('')
      : '<div class="empty-state">All clear! No open tickets.</div>';
  }

  function renderRooms() {
    const typeFilter = $('roomTypeFilter').value;
    const filtered = typeFilter === 'All'
      ? state.rooms
      : state.rooms.filter((r) => r.type === typeFilter);

    $('roomsGrid').innerHTML = filtered.length
      ? filtered.map((room) => `
          <article class="room-card">
            <div class="list-item-top">
              <div>
                <h3>${escapeHtml(room.name)}</h3>
                <div class="muted">${escapeHtml(room.building)} · ${escapeHtml(room.type)}</div>
              </div>
              <span class="badge badge-blue">${room.capacity} seats</span>
            </div>
            <div class="chip-list">
              ${room.amenities.map((a) => `<span class="chip">${escapeHtml(a)}</span>`).join('')}
            </div>
            <div>
              <div class="muted" style="margin-bottom:6px;">Click an open slot to book for <strong>${escapeHtml($('roomDateFilter').value)}</strong>:</div>
              <div class="slot-pills">
                ${state.timeSlots.map((slot) => {
                  const isBooked = room.bookedSlots.includes(slot);
                  return `<button type="button" class="slot-pill ${isBooked ? 'booked' : ''}" data-book-room="${escapeHtml(room.id)}" data-book-slot="${escapeHtml(slot)}" ${isBooked ? 'disabled' : ''}>${escapeHtml(slot)}</button>`;
                }).join('')}
              </div>
            </div>
          </article>
        `).join('')
      : '<div class="empty-state">No rooms match this filter.</div>';

    // Update modal dropdowns
    $('bookingRoomId').innerHTML = state.rooms
      .map((r) => `<option value="${escapeHtml(r.id)}">${escapeHtml(r.name)} (${escapeHtml(r.building)})</option>`)
      .join('');
    $('bookingSlot').innerHTML = state.timeSlots
      .map((s) => `<option value="${escapeHtml(s)}">${escapeHtml(s)}</option>`)
      .join('');

    // Bookings table
    $('bookingsTableBody').innerHTML = state.bookings.length
      ? state.bookings.map((b) => `
          <tr>
            <td><strong>${escapeHtml(b.roomName)}</strong><div class="muted">${escapeHtml(b.building)}</div></td>
            <td><strong>${escapeHtml(b.date)}</strong><div class="muted">${escapeHtml(b.slot)}</div></td>
            <td>${escapeHtml(b.purpose)}</td>
            <td>${escapeHtml(b.bookedBy)}<div class="muted">${escapeHtml(b.department)}</div></td>
            <td><button class="btn btn-danger-ghost btn-sm" data-delete-booking="${escapeHtml(b.id)}" type="button">Cancel</button></td>
          </tr>
        `).join('')
      : '<tr><td colspan="5" class="muted" style="text-align:center;padding:24px;">No upcoming reservations.</td></tr>';
  }

  function renderIssues() {
    const statusFilter = $('issueStatusFilter').value;
    const filtered = statusFilter
      ? state.issues.filter((i) => i.status === statusFilter)
      : state.issues;

    $('issuesList').innerHTML = filtered.length
      ? filtered.map((i) => {
          const nextStatus = i.status === 'Open' ? 'In Progress' : i.status === 'In Progress' ? 'Resolved' : 'Open';
          const actionLabel = i.status === 'Open' ? 'Start Work' : i.status === 'In Progress' ? 'Mark Resolved' : 'Reopen';
          return `
            <div class="list-item">
              <div class="list-item-top">
                <div>
                  <h3>${escapeHtml(i.title)}</h3>
                  <div class="meta-row" style="margin-top:4px;">
                    <span>${escapeHtml(i.location)}</span>
                    <span>·</span>
                    <span>${escapeHtml(i.category)}</span>
                    <span>·</span>
                    <span>By ${escapeHtml(i.reportedBy)}</span>
                    <span>·</span>
                    <span>${formatRelativeTime(i.createdAt)}</span>
                  </div>
                </div>
                <div style="display:flex;gap:6px;flex-wrap:wrap;justify-content:flex-end;">
                  <span class="badge ${priorityBadgeClass(i.priority)}">${escapeHtml(i.priority)}</span>
                  <span class="badge ${statusBadgeClass(i.status)}">${escapeHtml(i.status)}</span>
                </div>
              </div>
              ${i.description ? `<p>${escapeHtml(i.description)}</p>` : ''}
              <div style="display:flex;gap:8px;margin-top:11px;">
                <button class="btn btn-ghost btn-sm" type="button" data-issue-status="${escapeHtml(nextStatus)}" data-issue-id="${escapeHtml(i.id)}">${actionLabel}</button>
                <button class="btn btn-danger-ghost btn-sm" type="button" data-delete-issue="${escapeHtml(i.id)}">Delete</button>
              </div>
            </div>
          `;
        }).join('')
      : '<div class="empty-state">No tickets match this filter.</div>';
  }

  function renderNotices() {
    $('noticesList').innerHTML = state.notices.length
      ? state.notices.map((n) => `
          <div class="list-item">
            <div class="list-item-top">
              <h3>${n.pinned ? '📌 ' : ''}${escapeHtml(n.title)}</h3>
              <span class="badge ${noticeBadgeClass(n.category)}">${escapeHtml(n.category)}</span>
            </div>
            <p>${escapeHtml(n.body)}</p>
            <div class="meta-row" style="justify-content:space-between;">
              <span>${escapeHtml(n.author)} · ${formatRelativeTime(n.createdAt)}</span>
              <button class="btn btn-danger-ghost btn-sm" type="button" data-delete-notice="${escapeHtml(n.id)}">Remove</button>
            </div>
          </div>
        `).join('')
      : '<div class="empty-state">No notices published yet.</div>';
  }

  function renderSensors() {
    $('sensorTimestamp').textContent = state.lastSensorUpdate
      ? `Last telemetry sync: ${new Date(state.lastSensorUpdate).toLocaleTimeString()}`
      : 'Waiting for telemetry…';

    $('sensorsGrid').innerHTML = state.sensors.map((s) => {
      const airLabel = s.co2Ppm > 850 ? 'High CO₂' : s.co2Ppm > 700 ? 'Moderate' : 'Optimal';
      const airBadge = s.co2Ppm > 850 ? 'badge-red' : s.co2Ppm > 700 ? 'badge-amber' : 'badge-green';
      return `
        <article class="card">
          <div class="list-item-top">
            <div>
              <h2 style="margin:0;font-size:15.5px;">${escapeHtml(s.building)}</h2>
              <div class="muted">Occupancy: ${s.occupancyPct}%</div>
            </div>
            <span class="badge ${airBadge}">${airLabel}</span>
          </div>
          <div class="metric-grid">
            <div class="metric-box"><div class="label">Temperature</div><div class="val">${s.tempC}°C</div></div>
            <div class="metric-box"><div class="label">Humidity</div><div class="val">${s.humidityPct}%</div></div>
            <div class="metric-box"><div class="label">Power Draw</div><div class="val">${s.powerKw} kW</div></div>
            <div class="metric-box"><div class="label">Solar Offset</div><div class="val" style="color:var(--teal);">${s.solarKw} kW</div></div>
          </div>
          <div class="meta-row" style="margin-top:12px;">
            <span>CO₂ Level: <strong>${s.co2Ppm} ppm</strong></span>
          </div>
        </article>
      `;
    }).join('');
  }

  function renderTransport() {
    $('parkingGrid').innerHTML = state.parking.map((lot) => {
      const available = lot.total - lot.occupied;
      const pct = Math.round((lot.occupied / lot.total) * 100);
      const fillClass = pct >= 85 ? 'red' : pct >= 65 ? 'amber' : 'teal';
      return `
        <article class="card">
          <div class="list-item-top">
            <div>
              <h3 style="margin:0;font-size:15.5px;">${escapeHtml(lot.name)}</h3>
              <div class="muted">${escapeHtml(lot.zone)} · ${lot.evChargers} EV chargers</div>
            </div>
            <span class="badge ${available > 10 ? 'badge-green' : available > 0 ? 'badge-amber' : 'badge-red'}">${available} free</span>
          </div>
          <div style="margin-top:14px;">
            <div class="sensor-row-head" style="margin-bottom:6px;">
              <span>${lot.occupied} / ${lot.total} occupied</span>
              <strong>${pct}%</strong>
            </div>
            <div class="progress-track">
              <div class="progress-fill ${fillClass}" style="width:${pct}%"></div>
            </div>
          </div>
          <div class="lot-actions">
            <button class="btn btn-ghost btn-sm" type="button" data-park-id="${escapeHtml(lot.id)}" data-park-delta="-1">-1 Car Exit</button>
            <button class="btn btn-secondary btn-sm" type="button" data-park-id="${escapeHtml(lot.id)}" data-park-delta="1">+1 Car Entry</button>
          </div>
        </article>
      `;
    }).join('');

    $('shuttleGrid').innerHTML = state.shuttles.map((sh) => `
      <article class="card">
        <div class="list-item-top">
          <h3 style="margin:0;font-size:15.5px;">${escapeHtml(sh.route)}</h3>
          <span class="badge ${statusBadgeClass(sh.status)}">${escapeHtml(sh.status)}</span>
        </div>
        <p class="muted" style="margin-top:8px;line-height:1.45;">${escapeHtml(sh.stops)}</p>
        <div class="meta-row" style="margin-top:12px;justify-content:space-between;">
          <span>Next arrival: <strong>${sh.nextMins} min</strong></span>
          <span>Battery: <strong>${sh.batteryPct}%</strong></span>
        </div>
      </article>
    `).join('');
  }

  async function refreshAll() {
    try {
      const date = $('roomDateFilter').value || state.today;
      const [overview, roomsData, bookings, issues, notices, transport] = await Promise.all([
        api('/api/overview'),
        api(`/api/rooms?date=${encodeURIComponent(date)}`),
        api('/api/bookings'),
        api('/api/issues'),
        api('/api/notices'),
        api('/api/transport'),
      ]);

      state.today = overview.today;
      state.timeSlots = roomsData.timeSlots;
      state.rooms = roomsData.rooms;
      state.bookings = bookings;
      state.issues = issues;
      state.notices = notices;
      state.sensors = overview.sensors;
      state.energyHistory = overview.energyHistory;
      state.lastSensorUpdate = overview.lastSensorUpdate;
      state.parking = transport.parking;
      state.shuttles = transport.shuttles;

      $('todayLabel').textContent = new Date(`${state.today}T00:00:00`).toLocaleDateString(undefined, {
        weekday: 'short',
        month: 'short',
        day: 'numeric',
      });

      renderOverview(overview);
      renderRooms();
      renderIssues();
      renderNotices();
      renderSensors();
      renderTransport();
    } catch (err) {
      toast(err.message, 'error');
    }
  }

  function openBookingModal(roomId = null, slot = null) {
    $('bookingDate').value = $('roomDateFilter').value || state.today;
    if (roomId) $('bookingRoomId').value = roomId;
    if (slot) $('bookingSlot').value = slot;
    $('bookingModal').hidden = false;
  }

  function closeBookingModal() {
    $('bookingModal').hidden = true;
  }

  async function simulateSensors() {
    try {
      const res = await api('/api/sensors/simulate', { method: 'POST' });
      state.sensors = res.sensors;
      state.energyHistory = res.energyHistory;
      state.lastSensorUpdate = res.lastSensorUpdate;
      const overview = await api('/api/overview');
      renderOverview(overview);
      renderSensors();
      toast('Simulated fresh IoT telemetry readings.', 'success');
    } catch (err) {
      toast(err.message, 'error');
    }
  }

  function bindEvents() {
    document.querySelectorAll('.nav-item').forEach((btn) => {
      btn.addEventListener('click', () => switchTab(btn.dataset.tab));
    });

    document.querySelectorAll('[data-goto]').forEach((btn) => {
      btn.addEventListener('click', () => switchTab(btn.dataset.goto));
    });

    $('refreshBtn').addEventListener('click', async () => {
      await refreshAll();
      toast('Campus data refreshed.');
    });

    $('quickBookBtn').addEventListener('click', () => openBookingModal());
    $('openBookingModalBtn').addEventListener('click', () => openBookingModal());
    $('closeBookingModalBtn').addEventListener('click', closeBookingModal);
    $('cancelBookingModalBtn').addEventListener('click', closeBookingModal);
    $('bookingModal').addEventListener('click', (e) => {
      if (e.target === $('bookingModal')) closeBookingModal();
    });

    $('roomDateFilter').addEventListener('change', refreshAll);
    $('roomTypeFilter').addEventListener('change', renderRooms);
    $('issueStatusFilter').addEventListener('change', renderIssues);

    $('simulateSensorsBtn').addEventListener('click', simulateSensors);
    $('overviewSimBtn').addEventListener('click', simulateSensors);

    // Delegate clicks inside dynamic lists
    $('roomsGrid').addEventListener('click', (e) => {
      const btn = e.target.closest('[data-book-room]');
      if (!btn || btn.disabled) return;
      openBookingModal(btn.dataset.bookRoom, btn.dataset.bookSlot);
    });

    $('bookingsTableBody').addEventListener('click', async (e) => {
      const btn = e.target.closest('[data-delete-booking]');
      if (!btn) return;
      try {
        await api(`/api/bookings/${encodeURIComponent(btn.dataset.deleteBooking)}`, { method: 'DELETE' });
        await refreshAll();
        toast('Booking cancelled.', 'success');
      } catch (err) {
        toast(err.message, 'error');
      }
    });

    $('issuesList').addEventListener('click', async (e) => {
      const statusBtn = e.target.closest('[data-issue-status]');
      if (statusBtn) {
        try {
          await api(`/api/issues/${encodeURIComponent(statusBtn.dataset.issueId)}`, {
            method: 'PATCH',
            body: JSON.stringify({ status: statusBtn.dataset.issueStatus }),
          });
          await refreshAll();
          toast(`Ticket moved to ${statusBtn.dataset.issueStatus}.`, 'success');
        } catch (err) {
          toast(err.message, 'error');
        }
        return;
      }

      const delBtn = e.target.closest('[data-delete-issue]');
      if (delBtn) {
        try {
          await api(`/api/issues/${encodeURIComponent(delBtn.dataset.deleteIssue)}`, { method: 'DELETE' });
          await refreshAll();
          toast('Ticket deleted.', 'success');
        } catch (err) {
          toast(err.message, 'error');
        }
      }
    });

    $('noticesList').addEventListener('click', async (e) => {
      const delBtn = e.target.closest('[data-delete-notice]');
      if (!delBtn) return;
      try {
        await api(`/api/notices/${encodeURIComponent(delBtn.dataset.deleteNotice)}`, { method: 'DELETE' });
        await refreshAll();
        toast('Notice removed.', 'success');
      } catch (err) {
        toast(err.message, 'error');
      }
    });

    $('parkingGrid').addEventListener('click', async (e) => {
      const btn = e.target.closest('[data-park-id]');
      if (!btn) return;
      try {
        await api(`/api/parking/${encodeURIComponent(btn.dataset.parkId)}`, {
          method: 'PATCH',
          body: JSON.stringify({ delta: Number(btn.dataset.parkDelta) }),
        });
        await refreshAll();
      } catch (err) {
        toast(err.message, 'error');
      }
    });

    // Forms
    $('bookingForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      try {
        await api('/api/bookings', {
          method: 'POST',
          body: JSON.stringify({
            roomId: $('bookingRoomId').value,
            date: $('bookingDate').value,
            slot: $('bookingSlot').value,
            bookedBy: $('bookingName').value,
            department: $('bookingDept').value,
            purpose: $('bookingPurpose').value,
          }),
        });
        closeBookingModal();
        e.target.reset();
        await refreshAll();
        toast('Room reserved successfully!', 'success');
      } catch (err) {
        toast(err.message, 'error');
      }
    });

    $('issueForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      try {
        await api('/api/issues', {
          method: 'POST',
          body: JSON.stringify({
            title: $('issueTitle').value,
            location: $('issueLocation').value,
            category: $('issueCategory').value,
            priority: $('issuePriority').value,
            reportedBy: $('issueReporter').value,
            description: $('issueDescription').value,
          }),
        });
        e.target.reset();
        await refreshAll();
        toast('Maintenance ticket submitted.', 'success');
      } catch (err) {
        toast(err.message, 'error');
      }
    });

    $('noticeForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      try {
        await api('/api/notices', {
          method: 'POST',
          body: JSON.stringify({
            title: $('noticeTitle').value,
            category: $('noticeCategory').value,
            author: $('noticeAuthor').value,
            body: $('noticeBody').value,
            pinned: $('noticePinned').checked,
          }),
        });
        e.target.reset();
        await refreshAll();
        toast('Notice published to campus board.', 'success');
      } catch (err) {
        toast(err.message, 'error');
      }
    });
  }

  $('roomDateFilter').value = state.today;
  bindEvents();
  refreshAll();
})();
