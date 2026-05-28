import React, { useEffect, useState } from 'react';
import { Star, Monitor, Car, Calendar as CalIcon, Trash2 } from 'lucide-react';
import { API, formatApiError } from '../lib/api';
import { useToast } from '../context/ToastContext';

export function Favorites() {
  const { show } = useToast();
  const [favs, setFavs] = useState([]);
  const [resources, setResources] = useState({ desk: [], room: [], parking: [] });

  const load = async () => {
    try {
      const [f, d, r, p] = await Promise.all([
        API.get('/favorites'),
        API.get('/desks'),
        API.get('/rooms'),
        API.get('/parkings'),
      ]);
      setFavs(f.data);
      setResources({ desk: d.data, room: r.data, parking: p.data });
    } catch (e) { show(formatApiError(e), 'error'); }
  };
  useEffect(() => { load(); }, []);

  const remove = async (id) => { await API.delete(`/favorites/${id}`); load(); };

  const enrich = (fav) => resources[fav.resource_type]?.find(x => x.id === fav.resource_id);

  return (
    <div className="page-container" data-testid="favorites-page">
      <div className="page-header">
        <span className="bund-tag" style={{ marginBottom: 12 }}>Favoriten</span>
        <h1 className="page-title">Favorisierte Ressourcen</h1>
        <p className="page-subtitle">Schnellzugriff auf Ihre bevorzugten Arbeitsplätze und Parkplätze.</p>
      </div>

      {favs.length === 0 ? (
        <div className="empty-state">
          <Star size={32} color="var(--gold)" />
          <p style={{ marginTop: 10 }}>Sie haben noch keine Favoriten. Markieren Sie Ressourcen mit dem Stern-Symbol.</p>
        </div>
      ) : (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(260px, 1fr))', gap: 14 }}>
          {favs.map(fav => {
            const item = enrich(fav);
            let Icon = Monitor;
            if (fav.resource_type === 'room') Icon = CalIcon;
            if (fav.resource_type === 'parking') Icon = Car;
            return (
              <div key={fav.id} className="section-card" style={{ padding: 16 }} data-testid={`fav-card-${fav.id}`}>
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Icon size={18} color="var(--accent-color)" />
                    <strong>{item?.name || 'Ressource'}</strong>
                  </div>
                  <button className="icon-btn" onClick={() => remove(fav.id)} data-testid={`remove-fav-${fav.id}`}>
                    <Trash2 size={14} color="var(--danger)" />
                  </button>
                </div>
                <div className="small muted" style={{ marginTop: 6 }}>
                  {fav.resource_type === 'desk' ? 'Arbeitsplatz' : fav.resource_type === 'parking' ? 'Parkplatz' : 'Konferenzraum'}
                  {item?.type ? ` · ${item.type}` : ''}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
