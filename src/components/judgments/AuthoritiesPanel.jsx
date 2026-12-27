import React, { useState } from 'react';
import { base44 } from '@/api/base44Client';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Loader2, Search, BookOpen, Plus } from 'lucide-react';
import AuthorityRow from './AuthorityRow';
import {
  AUTHORITY_GROUPS,
  NOT_CHECKED,
  VALIDITY_NOTE,
  authorityGroup,
  sortAuthorities,
} from '@/lib/judgmentAuthority';

export default function AuthoritiesPanel({ point, onReload }) {
  const authorities = point.authorities || [];
  const [busy, setBusy] = useState('');
  const [finding, setFinding] = useState(false);
  const [addOpen, setAddOpen] = useState(false);
  const [form, setForm] = useState({ name: '', citation: '', stance: 'supports' });
  const [library, setLibrary] = useState(null);
  const [libraryPick, setLibraryPick] = useState('');

  const save = async (list) => {
    await base44.entities.JudgmentPoint.update(point.id, { authorities: list });
    onReload?.();
  };

  const findAuthority = async () => {
    setFinding(true);
    try {
      const response = await base44.functions.invoke('findHighestAuthority', {
        mode: 'find',
        point_title: point.title,
        point_quote: point.exact_quote || '',
      });
      const found = response.data?.cases || [];
      const byCitation = new Map(authorities.map((item) => [item.citation, item]));
      found.forEach((item) => {
        const existing = byCitation.get(item.citation);
        byCitation.set(item.citation, existing?.lead ? { ...item, lead: true } : item);
      });
      await save(sortAuthorities([...byCitation.values()]));
    } catch (error) {
      alert(`The authority search failed: ${error?.response?.data?.error || error.message}`);
    } finally {
      setFinding(false);
    }
  };

  const addManual = async () => {
    if (!form.name.trim() || !form.citation.trim()) return;
    const added = {
      name: form.name.trim(),
      citation: form.citation.trim(),
      stance: form.stance,
      source: 'Added by me',
      check_status: NOT_CHECKED,
      validity_note: VALIDITY_NOTE,
    };
    setForm({ name: '', citation: '', stance: 'supports' });
    setAddOpen(false);
    await save([...authorities, added]);
  };

  const openLibrary = async () => {
    if (library) {
      setLibrary(null);
      return;
    }
    const page = await base44.entities.CaseLaw.filter({}, { sort: 'name', limit: 100 });
    setLibrary(page.items || []);
  };

  const addFromLibrary = async () => {
    const record = (library || []).find((item) => item.id === libraryPick);
    if (!record) return;
    const added = {
      name: record.name,
      citation: record.neutral_citation || '',
      stance: 'supports',
      source: 'Added from my Case Law Library',
      check_status: NOT_CHECKED,
      official_url: record.official_url || '',
      principle: record.summary || '',
      validity_note: VALIDITY_NOTE,
    };
    setLibraryPick('');
    await save([...authorities, added]);
  };

  const checkOne = async (authority) => {
    setBusy(authority.citation);
    try {
      const response = await base44.functions.invoke('findHighestAuthority', {
        mode: 'check',
        name: authority.name,
        citation: authority.citation,
        quote: authority.quote || '',
        stance: authority.stance,
      });
      const checked = response.data?.case;
      if (checked) {
        const list = authorities.map((item) =>
          item.citation === authority.citation ? { ...checked, lead: item.lead, fit: item.fit, part_of_decision: item.part_of_decision, principle: item.principle || checked.principle } : item
        );
        await save(list);
      }
    } catch (error) {
      alert(`The check failed: ${error?.response?.data?.error || error.message}`);
    } finally {
      setBusy('');
    }
  };

  const makeLead = async (authority) => {
    const list = authorities.map((item) => ({
      ...item,
      lead: item.citation === authority.citation ? !item.lead : false,
    }));
    await save(list);
  };

  const grouped = AUTHORITY_GROUPS.map((group) => ({
    ...group,
    items: sortAuthorities(authorities.filter((authority) => authorityGroup(authority) === group.key)),
  }));

  return (
    <div className="space-y-3 border-t pt-3">
      <div className="flex flex-wrap items-center gap-2">
        <Button size="sm" onClick={findAuthority} disabled={finding}>
          {finding ? <Loader2 className="mr-1 h-4 w-4 animate-spin" /> : <Search className="mr-1 h-4 w-4" />}
          Find highest authority
        </Button>
        <Button size="sm" variant="outline" onClick={() => setAddOpen(!addOpen)}>
          <Plus className="mr-1 h-4 w-4" /> Add case myself
        </Button>
        <Button size="sm" variant="outline" onClick={openLibrary}>
          <BookOpen className="mr-1 h-4 w-4" /> Add from my Case Law Library
        </Button>
        <span className="text-xs text-slate-500">No AI credits used by adding a case</span>
      </div>

      {addOpen && (
        <div className="grid grid-cols-1 gap-2 rounded-lg border bg-slate-50 p-3 sm:grid-cols-4">
          <div className="sm:col-span-2">
            <Label>Case name</Label>
            <Input value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} placeholder="Smith v Jones" />
          </div>
          <div>
            <Label>Neutral citation</Label>
            <Input value={form.citation} onChange={(event) => setForm({ ...form, citation: event.target.value })} placeholder="[2023] EWCA Civ 12" />
          </div>
          <div>
            <Label>Stance</Label>
            <Select value={form.stance} onValueChange={(value) => setForm({ ...form, stance: value })}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="supports">Supports us</SelectItem>
                <SelectItem value="against">Against us</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="sm:col-span-4">
            <Button size="sm" onClick={addManual} disabled={!form.name.trim() || !form.citation.trim()}>Add case</Button>
          </div>
        </div>
      )}

      {library && (
        <div className="flex flex-wrap items-end gap-2 rounded-lg border bg-slate-50 p-3">
          <div className="min-w-[220px] flex-1">
            <Label>From your Case Law Library</Label>
            <Select value={libraryPick} onValueChange={setLibraryPick}>
              <SelectTrigger><SelectValue placeholder={library.length ? 'Choose a case' : 'No cases in the library'} /></SelectTrigger>
              <SelectContent>
                {library.map((item) => (
                  <SelectItem key={item.id} value={item.id}>
                    {item.name}{item.neutral_citation ? ` ${item.neutral_citation}` : ''}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <Button size="sm" onClick={addFromLibrary} disabled={!libraryPick}>Add case</Button>
        </div>
      )}

      {!authorities.length && <p className="text-xs text-slate-500">No cases on this point yet.</p>}

      {grouped.map((group) => (
        <div key={group.key}>
          <p className="mb-1 text-xs font-semibold uppercase tracking-wide text-slate-500">
            {group.label} ({group.items.length})
          </p>
          <div className="space-y-2">
            {group.items.map((authority) => (
              <AuthorityRow
                key={`${authority.citation}-${authority.name}`}
                authority={authority}
                onCheck={checkOne}
                onLead={makeLead}
                checking={busy === authority.citation}
              />
            ))}
            {!group.items.length && <p className="text-xs text-slate-400">None.</p>}
          </div>
        </div>
      ))}
    </div>
  );
}