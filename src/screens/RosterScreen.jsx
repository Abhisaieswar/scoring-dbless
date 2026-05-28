import { useState } from 'react';
import { useMatchStore, useRoster } from '../store/MatchStore.jsx';
import { VIEWS } from '../App.jsx';
import Header from '../components/Header.jsx';
import ConfirmModal from '../modals/ConfirmModal.jsx';
import { useToast } from '../components/Toast.jsx';
import { supabase } from '../lib/supabase.js';

export default function RosterScreen({ onNavigate }) {
  const roster = useRoster();
  const { actions } = useMatchStore();
  const toast = useToast();
  const [newName, setNewName] = useState('');
  const [newPhone, setNewPhone] = useState('');
  const [adding, setAdding] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [editingValue, setEditingValue] = useState('');
  const [confirmDelete, setConfirmDelete] = useState(null);

  const handleAdd = async () => {
    const trimmedName = newName.trim();
    const trimmedPhone = newPhone.trim();
    if (!trimmedName) return;

    // Local roster update is instant (optimistic) — UI stays responsive even if Supabase is slow.
    actions.addPlayer(trimmedName);

    setAdding(true);
    const { error } = await supabase
      .from('users')
      .insert({ name: trimmedName, phone_no: trimmedPhone || null });
    setAdding(false);

    if (error) {
      toast(`Saved locally — cloud sync failed: ${error.message}`);
    } else {
      setNewName('');
      setNewPhone('');
    }
  };

  const startEdit = (p) => {
    setEditingId(p.id);
    setEditingValue(p.name);
  };

  const commitEdit = () => {
    if (!editingId) return;
    actions.renamePlayer(editingId, editingValue);
    setEditingId(null);
    setEditingValue('');
  };

  const cancelEdit = () => {
    setEditingId(null);
    setEditingValue('');
  };

  const sorted = [...roster].sort((a, b) => a.name.localeCompare(b.name));

  return (
    <div id="app">
      <Header title="Manage Players" onBack={() => onNavigate(VIEWS.HOME)} />

      <div className="card">
        <div className="field">
          <label>Add player</label>
          <input
            type="text"
            value={newName}
            placeholder="Player name"
            onChange={(e) => setNewName(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') handleAdd();
            }}
          />
        </div>
        <div className="field">
          <label>Phone number (optional)</label>
          <div style={{ display: 'flex', gap: 8 }}>
            <input
              type="tel"
              value={newPhone}
              placeholder="e.g. +91 98765 43210"
              onChange={(e) => setNewPhone(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') handleAdd();
              }}
              style={{ flex: 1 }}
            />
            <button
              className="btn-primary"
              onClick={handleAdd}
              disabled={adding || !newName.trim()}
              style={{ width: 'auto', padding: '0 16px' }}
            >
              {adding ? 'Adding…' : 'Add'}
            </button>
          </div>
        </div>
      </div>

      <div style={{ marginTop: 8 }}>
        {sorted.length === 0 ? (
          <div className="empty-state">
            <div className="icon">👥</div>
            <div>No saved players yet</div>
            <div style={{ fontSize: 12, marginTop: 6 }}>
              Add names here, or just start a match — names you type in setup are saved automatically.
            </div>
          </div>
        ) : (
          sorted.map((p) => (
            <div key={p.id} className="roster-row">
              {editingId === p.id ? (
                <>
                  <input
                    type="text"
                    value={editingValue}
                    autoFocus
                    onChange={(e) => setEditingValue(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') commitEdit();
                      if (e.key === 'Escape') cancelEdit();
                    }}
                  />
                  <div className="roster-actions">
                    <button className="icon-btn" onClick={commitEdit}>Save</button>
                    <button className="icon-btn" onClick={cancelEdit}>Cancel</button>
                  </div>
                </>
              ) : (
                <>
                  <div className="name">{p.name}</div>
                  <div className="roster-actions">
                    <button className="icon-btn" onClick={() => startEdit(p)}>Rename</button>
                    <button
                      className="icon-btn danger"
                      onClick={() => setConfirmDelete(p)}
                    >
                      Delete
                    </button>
                  </div>
                </>
              )}
            </div>
          ))
        )}
      </div>

      {confirmDelete && (
        <ConfirmModal
          title="Delete player?"
          body={`Remove "${confirmDelete.name}" from your saved roster. Past matches will keep this name.`}
          confirmText="Delete"
          onCancel={() => setConfirmDelete(null)}
          onConfirm={() => {
            actions.removePlayer(confirmDelete.id);
            setConfirmDelete(null);
          }}
        />
      )}
    </div>
  );
}
