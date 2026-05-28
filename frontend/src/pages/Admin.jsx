import React, { useEffect, useState } from 'react';
import { API, formatApiError } from '../lib/api';
import { useToast } from '../context/ToastContext';
import { Users, Tag, Building2, ShieldCheck, Server, FileText, Plus, Trash2, Edit3, Upload, X } from 'lucide-react';

const TABS = [
  { id: 'users', label: 'Benutzer', icon: Users },
  { id: 'labels', label: 'Labels', icon: Tag },
  { id: 'properties', label: 'Liegenschaften', icon: Building2 },
  { id: 'rules', label: 'Buchungsregeln', icon: FileText },
  { id: 'compliance', label: 'Compliance', icon: ShieldCheck },
];

export function Admin() {
  const { show } = useToast();
  const [tab, setTab] = useState('users');

  return (
    <div className="page-container" data-testid="admin-page">
      <div className="page-header">
        <span className="bund-tag" style={{ marginBottom: 12 }}>Verwaltung</span>
        <h1 className="page-title">Administration</h1>
        <p className="page-subtitle">Benutzer, Labels, Liegenschaften, Regeln und Compliance-Status.</p>
      </div>

      <div className="filter-options" style={{ marginBottom: 22, display: 'inline-flex' }} data-testid="admin-tabs">
        {TABS.map(t => {
          const Icon = t.icon;
          return (
            <button
              key={t.id}
              className={`filter-btn ${tab === t.id ? 'active' : ''}`}
              onClick={() => setTab(t.id)}
              data-testid={`admin-tab-${t.id}`}
              style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}
            >
              <Icon size={14} /> {t.label}
            </button>
          );
        })}
      </div>

      {tab === 'users' && <UsersAdmin show={show} />}
      {tab === 'labels' && <LabelsAdmin show={show} />}
      {tab === 'properties' && <PropertiesAdmin show={show} />}
      {tab === 'rules' && <RulesAdmin show={show} />}
      {tab === 'compliance' && <Compliance />}
    </div>
  );
}

function UsersAdmin({ show }) {
  const [users, setUsers] = useState([]);
  const [labels, setLabels] = useState([]);
  const [edit, setEdit] = useState(null);
  const [loading, setLoading] = useState(true);

  const load = async () => {
    try {
      const [u, l] = await Promise.all([API.get('/users'), API.get('/labels')]);
      setUsers(u.data); setLabels(l.data);
    } catch (e) { show(formatApiError(e), 'error'); } finally { setLoading(false); }
  };
  useEffect(() => { load(); }, []);

  const save = async () => {
    try {
      await API.patch(`/users/${edit.id}`, { role: edit.role, labels: edit.labels });
      show('Benutzer aktualisiert', 'success'); setEdit(null); load();
    } catch (e) { show(formatApiError(e), 'error'); }
  };

  const del = async (id) => {
    if (!confirm('Benutzer wirklich löschen?')) return;
    try { await API.delete(`/users/${id}`); show('Benutzer gelöscht', 'success'); load(); }
    catch (e) { show(formatApiError(e), 'error'); }
  };

  if (loading) return <div className="muted">Wird geladen…</div>;

  return (
    <div className="section-card" data-testid="users-admin">
      <h2><Users size={18} style={{ verticalAlign: 'middle', marginRight: 6 }} /> Benutzerverwaltung ({users.length})</h2>
      <div style={{ overflowX: 'auto' }}>
        <table style={{ width: '100%', borderCollapse: 'collapse', marginTop: 12 }}>
          <thead>
            <tr style={{ textAlign: 'left', borderBottom: '2px solid var(--border-color)' }}>
              <th style={{ padding: '10px 8px', fontSize: '0.75rem', textTransform: 'uppercase', color: 'var(--text-secondary)' }}>Name</th>
              <th style={{ padding: '10px 8px', fontSize: '0.75rem', textTransform: 'uppercase', color: 'var(--text-secondary)' }}>E-Mail</th>
              <th style={{ padding: '10px 8px', fontSize: '0.75rem', textTransform: 'uppercase', color: 'var(--text-secondary)' }}>Rolle</th>
              <th style={{ padding: '10px 8px', fontSize: '0.75rem', textTransform: 'uppercase', color: 'var(--text-secondary)' }}>Labels</th>
              <th style={{ padding: '10px 8px', fontSize: '0.75rem', textTransform: 'uppercase', color: 'var(--text-secondary)', textAlign: 'right' }}>Aktion</th>
            </tr>
          </thead>
          <tbody>
            {users.map(u => (
              <tr key={u.id} style={{ borderBottom: '1px solid var(--border-color)' }} data-testid={`user-row-${u.id}`}>
                <td style={{ padding: '12px 8px', fontWeight: 500 }}>{u.name}</td>
                <td style={{ padding: '12px 8px', color: 'var(--text-secondary)' }}>{u.email}</td>
                <td style={{ padding: '12px 8px' }}>
                  {u.role === 'admin'
                    ? <span className="bund-tag">Admin</span>
                    : <span className="muted small">Beschäftigt</span>}
                </td>
                <td style={{ padding: '12px 8px' }}>
                  {(u.labels || []).map(l => (
                    <span key={l} style={{ background: 'var(--accent-soft)', color: 'var(--accent-color)', padding: '3px 8px', borderRadius: 'var(--radius-full)', fontSize: '0.72rem', marginRight: 4, fontWeight: 500 }}>{l}</span>
                  ))}
                  {(!u.labels || u.labels.length === 0) && <span className="muted small">—</span>}
                </td>
                <td style={{ padding: '12px 8px', textAlign: 'right' }}>
                  <button className="btn-ghost" onClick={() => setEdit({ ...u, labels: u.labels || [] })} data-testid={`edit-user-${u.id}`}>
                    <Edit3 size={14} />
                  </button>
                  <button className="btn-ghost" onClick={() => del(u.id)} data-testid={`delete-user-${u.id}`}>
                    <Trash2 size={14} color="var(--danger)" />
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {edit && (
        <Modal onClose={() => setEdit(null)} title={`Bearbeiten: ${edit.name}`}>
          <div className="form-group">
            <label>Rolle</label>
            <select value={edit.role} onChange={(e) => setEdit({ ...edit, role: e.target.value })} data-testid="edit-role-select">
              <option value="user">Beschäftigt</option>
              <option value="admin">Administrator</option>
            </select>
          </div>
          <div className="form-group">
            <label>Labels</label>
            <div className="flex gap-2" style={{ flexWrap: 'wrap' }}>
              {labels.map(l => {
                const active = edit.labels.includes(l.name);
                return (
                  <button
                    key={l.id}
                    type="button"
                    onClick={() => setEdit({
                      ...edit,
                      labels: active ? edit.labels.filter(x => x !== l.name) : [...edit.labels, l.name],
                    })}
                    style={{
                      padding: '6px 12px', borderRadius: 'var(--radius-full)',
                      background: active ? l.color : 'var(--bg-soft)',
                      color: active ? 'white' : 'var(--text-primary)',
                      fontSize: '0.82rem', fontWeight: 500, border: '1px solid var(--border-color)',
                    }}
                    data-testid={`toggle-label-${l.id}`}
                  >
                    {l.name}
                  </button>
                );
              })}
            </div>
          </div>
          <button className="btn-primary" onClick={save} data-testid="save-user-button">Speichern</button>
        </Modal>
      )}
    </div>
  );
}

function LabelsAdmin({ show }) {
  const [labels, setLabels] = useState([]);
  const [name, setName] = useState('');
  const [color, setColor] = useState('#003c7d');

  const load = async () => { const { data } = await API.get('/labels'); setLabels(data); };
  useEffect(() => { load(); }, []);

  const create = async () => {
    if (!name.trim()) return;
    try { await API.post('/labels', { name, color }); setName(''); show('Label angelegt', 'success'); load(); }
    catch (e) { show(formatApiError(e), 'error'); }
  };

  const del = async (id) => {
    try { await API.delete(`/labels/${id}`); load(); }
    catch (e) { show(formatApiError(e), 'error'); }
  };

  return (
    <div className="section-card" data-testid="labels-admin">
      <h2><Tag size={18} style={{ verticalAlign: 'middle', marginRight: 6 }} /> Benutzerlabel</h2>
      <div className="flex gap-2" style={{ marginTop: 12, marginBottom: 18, alignItems: 'flex-end', flexWrap: 'wrap' }}>
        <div style={{ flex: 1, minWidth: 200 }}>
          <label className="small muted">Bezeichnung</label>
          <input value={name} onChange={(e) => setName(e.target.value)} placeholder="z.B. Datenschutzbeauftragte" data-testid="label-name-input" />
        </div>
        <div>
          <label className="small muted">Farbe</label>
          <input type="color" value={color} onChange={(e) => setColor(e.target.value)} style={{ height: 42, width: 60, padding: 4 }} data-testid="label-color-input" />
        </div>
        <button className="btn-primary" onClick={create} data-testid="create-label-button"><Plus size={14} /> Erstellen</button>
      </div>

      <div className="flex gap-2" style={{ flexWrap: 'wrap' }}>
        {labels.map(l => (
          <div key={l.id} style={{ padding: '8px 14px', borderRadius: 'var(--radius-full)', background: l.color, color: 'white', fontWeight: 500, fontSize: '0.85rem', display: 'inline-flex', alignItems: 'center', gap: 8 }} data-testid={`label-chip-${l.id}`}>
            {l.name}
            <button onClick={() => del(l.id)} style={{ background: 'rgba(255,255,255,0.2)', borderRadius: '50%', width: 18, height: 18, display: 'flex', alignItems: 'center', justifyContent: 'center' }} data-testid={`delete-label-${l.id}`}>
              <X size={11} />
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}

function PropertiesAdmin({ show }) {
  const [properties, setProperties] = useState([]);
  const [floors, setFloors] = useState([]);
  const [name, setName] = useState('');
  const [address, setAddress] = useState('');

  const load = async () => {
    const [p, f] = await Promise.all([API.get('/properties'), API.get('/floors')]);
    setProperties(p.data); setFloors(f.data);
  };
  useEffect(() => { load(); }, []);

  const create = async () => {
    if (!name.trim()) return;
    try { await API.post('/properties', { name, address }); setName(''); setAddress(''); load(); show('Liegenschaft angelegt', 'success'); }
    catch (e) { show(formatApiError(e), 'error'); }
  };

  const del = async (id) => {
    if (!confirm('Liegenschaft inkl. aller Ressourcen löschen?')) return;
    try { await API.delete(`/properties/${id}`); load(); }
    catch (e) { show(formatApiError(e), 'error'); }
  };

  const onUpload = (floorId, file) => {
    const reader = new FileReader();
    reader.onload = async () => {
      try {
        await API.patch(`/floors/${floorId}`, { floor_plan_url: reader.result });
        show('Grundriss hochgeladen', 'success'); load();
      } catch (e) { show(formatApiError(e), 'error'); }
    };
    reader.readAsDataURL(file);
  };

  return (
    <div className="section-card" data-testid="properties-admin">
      <h2><Building2 size={18} style={{ verticalAlign: 'middle', marginRight: 6 }} /> Liegenschaften ({properties.length})</h2>
      <div className="flex gap-2" style={{ marginTop: 12, alignItems: 'flex-end', flexWrap: 'wrap' }}>
        <div style={{ flex: 1, minWidth: 200 }}>
          <label className="small muted">Name</label>
          <input value={name} onChange={(e) => setName(e.target.value)} placeholder="z.B. Hauptgebäude" data-testid="property-name-input" />
        </div>
        <div style={{ flex: 2, minWidth: 240 }}>
          <label className="small muted">Adresse</label>
          <input value={address} onChange={(e) => setAddress(e.target.value)} placeholder="Adenauerallee 99, 53113 Bonn" data-testid="property-address-input" />
        </div>
        <button className="btn-primary" onClick={create} data-testid="create-property-button"><Plus size={14} /> Anlegen</button>
      </div>

      <div style={{ marginTop: 18, display: 'flex', flexDirection: 'column', gap: 12 }}>
        {properties.map(p => (
          <div key={p.id} style={{ padding: 14, background: 'var(--bg-soft)', borderRadius: 'var(--radius-md)' }} data-testid={`property-row-${p.id}`}>
            <div className="flex items-center justify-between">
              <div>
                <strong>{p.name}</strong>
                <div className="small muted">{p.address}</div>
              </div>
              <button className="btn-ghost" onClick={() => del(p.id)} data-testid={`delete-property-${p.id}`}><Trash2 size={14} color="var(--danger)" /></button>
            </div>
            <div style={{ marginTop: 10, display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(220px, 1fr))', gap: 8 }}>
              {floors.filter(f => f.property_id === p.id).map(f => (
                <div key={f.id} style={{ padding: 10, background: 'var(--surface-color)', borderRadius: 'var(--radius-sm)', border: '1px solid var(--border-color)' }}>
                  <div className="flex items-center justify-between">
                    <strong className="small">{f.name}</strong>
                    <label className="btn-ghost small" style={{ cursor: 'pointer' }} data-testid={`upload-floor-${f.id}`}>
                      <Upload size={12} /> Plan
                      <input type="file" accept="image/*" style={{ display: 'none' }} onChange={(e) => e.target.files[0] && onUpload(f.id, e.target.files[0])} />
                    </label>
                  </div>
                  {f.floor_plan_url && (
                    <img src={f.floor_plan_url} alt="" style={{ width: '100%', marginTop: 8, borderRadius: 4 }} />
                  )}
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

function RulesAdmin({ show }) {
  const [rules, setRules] = useState([]);
  const [form, setForm] = useState({ name: '', max_advance_days: 90, max_bookings_per_day: 1, applies_to_resource_types: [] });

  const load = async () => { const { data } = await API.get('/rules'); setRules(data); };
  useEffect(() => { load(); }, []);

  const create = async () => {
    if (!form.name.trim()) return;
    try { await API.post('/rules', form); load(); show('Regel angelegt', 'success'); }
    catch (e) { show(formatApiError(e), 'error'); }
  };

  const del = async (id) => { await API.delete(`/rules/${id}`); load(); };

  return (
    <div className="section-card" data-testid="rules-admin">
      <h2><FileText size={18} style={{ verticalAlign: 'middle', marginRight: 6 }} /> Buchungsregeln</h2>
      <p className="muted small" style={{ marginBottom: 14 }}>
        Legen Sie fest, wie lange im Voraus und wie oft pro Tag Buchungen möglich sind.
      </p>

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr 1fr auto', gap: 12, alignItems: 'flex-end', marginBottom: 18 }}>
        <div>
          <label className="small muted">Name</label>
          <input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} data-testid="rule-name-input" />
        </div>
        <div>
          <label className="small muted">Tage im Voraus</label>
          <input type="number" value={form.max_advance_days} onChange={(e) => setForm({ ...form, max_advance_days: +e.target.value })} data-testid="rule-advance-input" />
        </div>
        <div>
          <label className="small muted">Max/Tag</label>
          <input type="number" value={form.max_bookings_per_day} onChange={(e) => setForm({ ...form, max_bookings_per_day: +e.target.value })} data-testid="rule-max-input" />
        </div>
        <div>
          <label className="small muted">Typen</label>
          <select multiple value={form.applies_to_resource_types} onChange={(e) => setForm({ ...form, applies_to_resource_types: Array.from(e.target.selectedOptions, o => o.value) })} data-testid="rule-types-select">
            <option value="desk">Arbeitsplatz</option>
            <option value="room">Raum</option>
            <option value="parking">Parkplatz</option>
          </select>
        </div>
        <button className="btn-primary" onClick={create} data-testid="create-rule-button">Anlegen</button>
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
        {rules.map(r => (
          <div key={r.id} style={{ padding: 12, background: 'var(--bg-soft)', borderRadius: 'var(--radius-md)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }} data-testid={`rule-row-${r.id}`}>
            <div>
              <strong>{r.name}</strong>
              <div className="small muted">
                Max {r.max_advance_days} Tage Vorlauf · {r.max_bookings_per_day}/Tag · {(r.applies_to_resource_types || []).join(', ') || 'alle Typen'}
              </div>
            </div>
            <button className="btn-ghost" onClick={() => del(r.id)} data-testid={`delete-rule-${r.id}`}><Trash2 size={14} color="var(--danger)" /></button>
          </div>
        ))}
      </div>
    </div>
  );
}

function Compliance() {
  const items = [
    { icon: Server, title: 'Hosting', value: 'Rechenzentren in Deutschland (BRD)' },
    { icon: ShieldCheck, title: 'ISO/IEC 27001', value: 'Zertifiziert' },
    { icon: ShieldCheck, title: 'C5-Testat (BSI)', value: 'Vorhanden' },
    { icon: ShieldCheck, title: 'DSGVO / BDSG', value: 'Konform — Daten verlassen den EWR nicht' },
    { icon: ShieldCheck, title: 'Verschlüsselung', value: 'TLS 1.2+ / AES-256 at rest' },
    { icon: ShieldCheck, title: '2FA Mitarbeitende', value: 'Verpflichtend, VPN + IP-Whitelist' },
    { icon: ShieldCheck, title: 'Passwort-Hashing', value: 'bcrypt mit Salt' },
    { icon: ShieldCheck, title: 'Token-Widerruf', value: 'Pro Benutzer & plattformweit möglich' },
  ];
  return (
    <div className="section-card" data-testid="compliance-card">
      <h2><ShieldCheck size={18} style={{ verticalAlign: 'middle', marginRight: 6 }} /> Compliance &amp; Sicherheit</h2>
      <p className="muted small" style={{ marginBottom: 16 }}>
        Anforderungen aus der Leistungsbeschreibung — Übersicht des Erfüllungsstatus.
      </p>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: 12 }}>
        {items.map((it, i) => {
          const Icon = it.icon;
          return (
            <div key={i} style={{ padding: 14, background: 'var(--success-soft)', borderRadius: 'var(--radius-md)', borderLeft: '3px solid var(--success)' }}>
              <div className="flex items-center gap-2" style={{ color: 'var(--success)' }}>
                <Icon size={16} />
                <strong className="small">{it.title}</strong>
              </div>
              <p className="small" style={{ marginTop: 4, color: 'var(--text-primary)' }}>{it.value}</p>
            </div>
          );
        })}
      </div>
    </div>
  );
}

function Modal({ children, onClose, title }) {
  return (
    <div style={{ position: 'fixed', inset: 0, background: 'rgba(10, 31, 59, 0.5)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 100, padding: 20 }}
         onClick={onClose} data-testid="modal-backdrop">
      <div style={{ background: 'white', borderRadius: 'var(--radius-lg)', padding: 28, width: '100%', maxWidth: 480, boxShadow: 'var(--shadow-lg)' }} onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between" style={{ marginBottom: 18 }}>
          <h3 style={{ fontFamily: 'var(--font-display)', fontSize: '1.2rem' }}>{title}</h3>
          <button className="icon-btn" onClick={onClose} data-testid="modal-close"><X size={18} /></button>
        </div>
        {children}
      </div>
    </div>
  );
}
