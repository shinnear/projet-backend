import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import {
  Box, Card, CardContent, Typography, Button, TextField, MenuItem,
  Chip, Alert, IconButton, Tooltip, Avatar, Stack, Pagination,
  Dialog, DialogTitle, DialogContent, DialogActions, InputAdornment,
  Table, TableBody, TableCell, TableContainer, TableHead, TableRow, Paper,
  Select, FormControl, InputLabel,
} from '@mui/material';
import {
  SearchOutlined, AddOutlined, ToggleOnOutlined, ToggleOffOutlined,
  DeleteOutlined, EditOutlined, AdminPanelSettingsOutlined,
} from '@mui/icons-material';
import { usersAPI } from '../../api/users';
import { useAuth }  from '../../contexts/AuthContext';
import PageHeader   from '../../components/PageHeader';
import dayjs from 'dayjs';

const ROLES      = ['candidat', 'recruteur', 'formateur', 'superadmin'];
const ROLE_COLOR = { candidat: 'primary', recruteur: 'secondary', formateur: 'success', superadmin: 'error' };

export default function BackofficeUsers() {
  const { user: me } = useAuth();
  const qc = useQueryClient();

  const [search,      setSearch]      = useState('');
  const [searchInput, setSearchInput] = useState('');
  const [roleFilter,  setRoleFilter]  = useState('');
  const [isActive,    setIsActive]    = useState('');
  const [page,        setPage]        = useState(1);
  const [msg,         setMsg]         = useState('');
  const [err,         setErr]         = useState('');

  // Dialogs
  const [createOpen,  setCreateOpen]  = useState(false);
  const [roleDialog,  setRoleDialog]  = useState(null); // { id, currentRole }
  const [deleteDialog,setDeleteDialog]= useState(null); // { id, nom }
  const [newRole,     setNewRole]     = useState('');

  const { data, isLoading } = useQuery({
    queryKey: ['backoffice-users', search, roleFilter, isActive, page],
    queryFn: () => usersAPI.backofficeUsers({
      search:   search   || undefined,
      role:     roleFilter || undefined,
      isActive: isActive  || undefined,
      page, limit: 10,
      sortBy: 'createdAt', sortOrder: 'desc',
    }),
  });

  const users      = data?.data?.users  || [];
  const totalPages = data?.data?.pages  || 1;
  const total      = data?.data?.total  || 0;

  const refresh = () => qc.invalidateQueries(['backoffice-users']);
  const ok  = (m) => { setMsg(m); refresh(); };
  const bad = (e) => setErr(e.response?.data?.message || 'Erreur');

  const toggleMutation  = useMutation({ mutationFn: (id) => usersAPI.toggleActive(id),          onSuccess: () => ok('Statut modifié'),     onError: bad });
  const roleMutation    = useMutation({ mutationFn: ({ id, role }) => usersAPI.changeRole(id, role), onSuccess: () => ok('Rôle modifié'),  onError: bad });
  const deleteMutation  = useMutation({ mutationFn: (id) => usersAPI.hardDelete(id),            onSuccess: () => { ok('Utilisateur supprimé'); setDeleteDialog(null); }, onError: bad });
  const createMutation  = useMutation({ mutationFn: (d) => usersAPI.createBackoffice(d),         onSuccess: () => { ok('Utilisateur créé'); setCreateOpen(false); resetCreate(); }, onError: bad });

  const { register: regCreate, handleSubmit: handleCreate, reset: resetCreate, formState: { errors: createErrors } } = useForm({ defaultValues: { role: 'candidat' } });

  const handleSearch = (e) => { e.preventDefault(); setSearch(searchInput); setPage(1); };

  const confirmRoleChange = () => {
    if (newRole && roleDialog) {
      roleMutation.mutate({ id: roleDialog.id, role: newRole });
      setRoleDialog(null);
    }
  };

  return (
    <Box>
      <PageHeader
        title="Gestion des utilisateurs"
        subtitle={`${total} utilisateur(s) au total`}
        action={{ label: 'Créer un utilisateur', icon: <AddOutlined />, onClick: () => setCreateOpen(true) }}
      />

      {msg && <Alert severity="success" sx={{ mb: 2 }} onClose={() => setMsg('')}>{msg}</Alert>}
      {err && <Alert severity="error"   sx={{ mb: 2 }} onClose={() => setErr('')}>{err}</Alert>}

      {/* Filters */}
      <Card sx={{ mb: 3 }}>
        <CardContent>
          <Box component="form" onSubmit={handleSearch} sx={{ display: 'flex', gap: 2, flexWrap: 'wrap', alignItems: 'center' }}>
            <TextField
              size="small" placeholder="Rechercher nom, email..." value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              InputProps={{ startAdornment: <InputAdornment position="start"><SearchOutlined fontSize="small" /></InputAdornment> }}
              sx={{ flex: 1, minWidth: 220 }}
            />
            <TextField select size="small" label="Rôle" value={roleFilter} onChange={(e) => { setRoleFilter(e.target.value); setPage(1); }} sx={{ minWidth: 140 }}>
              <MenuItem value="">Tous les rôles</MenuItem>
              {ROLES.map(r => <MenuItem key={r} value={r}>{r}</MenuItem>)}
            </TextField>
            <TextField select size="small" label="Statut" value={isActive} onChange={(e) => { setIsActive(e.target.value); setPage(1); }} sx={{ minWidth: 140 }}>
              <MenuItem value="">Tous</MenuItem>
              <MenuItem value="true">Actifs</MenuItem>
              <MenuItem value="false">Inactifs</MenuItem>
            </TextField>
            <Button type="submit" variant="contained" size="small">Rechercher</Button>
            <Button size="small" onClick={() => { setSearch(''); setSearchInput(''); setRoleFilter(''); setIsActive(''); setPage(1); }}>
              Réinitialiser
            </Button>
          </Box>
        </CardContent>
      </Card>

      {/* Table */}
      <TableContainer component={Paper}>
        <Table>
          <TableHead>
            <TableRow sx={{ bgcolor: 'grey.50' }}>
              <TableCell>Utilisateur</TableCell>
              <TableCell>Rôle</TableCell>
              <TableCell>Statut</TableCell>
              <TableCell>Inscrit le</TableCell>
              <TableCell align="right">Actions</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {isLoading ? (
              <TableRow><TableCell colSpan={5} align="center">Chargement...</TableCell></TableRow>
            ) : users.length === 0 ? (
              <TableRow><TableCell colSpan={5} align="center">Aucun utilisateur trouvé</TableCell></TableRow>
            ) : (
              users.map((u) => {
                const isSelf = u._id === me?.id;
                return (
                  <TableRow key={u._id} hover sx={{ opacity: u.isActive ? 1 : 0.6 }}>
                    <TableCell>
                      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
                        <Avatar sx={{ width: 36, height: 36, bgcolor: `${ROLE_COLOR[u.role]}.main`, fontSize: 13 }}>
                          {u.prenom?.[0]}{u.nom?.[0]}
                        </Avatar>
                        <Box>
                          <Typography variant="body2" fontWeight={600}>{u.prenom} {u.nom} {isSelf && <Chip label="Vous" size="small" sx={{ ml: 0.5 }} />}</Typography>
                          <Typography variant="caption" color="text.secondary">{u.email}</Typography>
                        </Box>
                      </Box>
                    </TableCell>
                    <TableCell>
                      <Chip label={u.role} color={ROLE_COLOR[u.role] || 'default'} size="small" />
                    </TableCell>
                    <TableCell>
                      <Chip
                        label={u.isActive ? 'Actif' : 'Inactif'}
                        color={u.isActive ? 'success' : 'default'}
                        size="small" variant={u.isActive ? 'filled' : 'outlined'}
                      />
                    </TableCell>
                    <TableCell>
                      <Typography variant="caption">{dayjs(u.createdAt).format('DD/MM/YYYY')}</Typography>
                    </TableCell>
                    <TableCell align="right">
                      <Stack direction="row" spacing={0.5} justifyContent="flex-end">
                        {/* Toggle active */}
                        <Tooltip title={u.isActive ? 'Désactiver' : 'Activer'}>
                          <span>
                            <IconButton
                              size="small"
                              color={u.isActive ? 'success' : 'default'}
                              onClick={() => toggleMutation.mutate(u._id)}
                              disabled={isSelf || toggleMutation.isPending}
                            >
                              {u.isActive ? <ToggleOnOutlined /> : <ToggleOffOutlined />}
                            </IconButton>
                          </span>
                        </Tooltip>

                        {/* Change role */}
                        <Tooltip title="Changer le rôle">
                          <span>
                            <IconButton
                              size="small" color="primary"
                              onClick={() => { setRoleDialog({ id: u._id, currentRole: u.role }); setNewRole(u.role); }}
                              disabled={isSelf}
                            >
                              <AdminPanelSettingsOutlined fontSize="small" />
                            </IconButton>
                          </span>
                        </Tooltip>

                        {/* Hard delete */}
                        <Tooltip title="Supprimer définitivement">
                          <span>
                            <IconButton
                              size="small" color="error"
                              onClick={() => setDeleteDialog({ id: u._id, nom: `${u.prenom} ${u.nom}` })}
                              disabled={isSelf}
                            >
                              <DeleteOutlined fontSize="small" />
                            </IconButton>
                          </span>
                        </Tooltip>
                      </Stack>
                    </TableCell>
                  </TableRow>
                );
              })
            )}
          </TableBody>
        </Table>
      </TableContainer>

      {totalPages > 1 && (
        <Box sx={{ display: 'flex', justifyContent: 'center', mt: 3 }}>
          <Pagination count={totalPages} page={page} onChange={(_, v) => setPage(v)} color="primary" />
        </Box>
      )}

      {/* Create user dialog */}
      <Dialog open={createOpen} onClose={() => setCreateOpen(false)} maxWidth="sm" fullWidth>
        <DialogTitle>Créer un utilisateur</DialogTitle>
        <DialogContent>
          <Box component="form" id="create-user-form" onSubmit={handleCreate((d) => createMutation.mutate(d))}>
            <Box sx={{ display: 'flex', gap: 1, mt: 1 }}>
              <TextField fullWidth size="small" label="Nom"    {...regCreate('nom',    { required: 'Requis' })} error={!!createErrors.nom}    helperText={createErrors.nom?.message} />
              <TextField fullWidth size="small" label="Prénom" {...regCreate('prenom', { required: 'Requis' })} error={!!createErrors.prenom} helperText={createErrors.prenom?.message} />
            </Box>
            <TextField fullWidth size="small" label="Email" type="email" margin="normal"
              {...regCreate('email', { required: 'Requis' })} error={!!createErrors.email} helperText={createErrors.email?.message} />
            <TextField fullWidth size="small" label="Mot de passe" type="password" margin="normal"
              {...regCreate('password', { required: 'Requis', minLength: { value: 6, message: 'Min 6 caractères' } })}
              error={!!createErrors.password} helperText={createErrors.password?.message} />
            <TextField fullWidth select size="small" label="Rôle" margin="normal" defaultValue="candidat" {...regCreate('role')}>
              {ROLES.map(r => <MenuItem key={r} value={r}>{r}</MenuItem>)}
            </TextField>
          </Box>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setCreateOpen(false)}>Annuler</Button>
          <Button type="submit" form="create-user-form" variant="contained" disabled={createMutation.isPending}>
            {createMutation.isPending ? 'Création...' : 'Créer'}
          </Button>
        </DialogActions>
      </Dialog>

      {/* Change role dialog */}
      <Dialog open={!!roleDialog} onClose={() => setRoleDialog(null)}>
        <DialogTitle>Changer le rôle</DialogTitle>
        <DialogContent sx={{ pt: 2 }}>
          <FormControl fullWidth size="small">
            <InputLabel>Nouveau rôle</InputLabel>
            <Select value={newRole} label="Nouveau rôle" onChange={(e) => setNewRole(e.target.value)}>
              {ROLES.map(r => <MenuItem key={r} value={r}>{r}</MenuItem>)}
            </Select>
          </FormControl>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setRoleDialog(null)}>Annuler</Button>
          <Button variant="contained" onClick={confirmRoleChange} disabled={roleMutation.isPending}>Confirmer</Button>
        </DialogActions>
      </Dialog>

      {/* Hard delete confirm */}
      <Dialog open={!!deleteDialog} onClose={() => setDeleteDialog(null)}>
        <DialogTitle>Supprimer définitivement ?</DialogTitle>
        <DialogContent>
          <Alert severity="error" sx={{ mb: 1 }}>
            Cette action est irréversible. L'utilisateur <strong>{deleteDialog?.nom}</strong> sera supprimé définitivement.
          </Alert>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setDeleteDialog(null)}>Annuler</Button>
          <Button color="error" variant="contained" onClick={() => deleteMutation.mutate(deleteDialog.id)} disabled={deleteMutation.isPending}>
            Supprimer définitivement
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
}
