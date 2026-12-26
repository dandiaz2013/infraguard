import React from 'react';
import { Badge } from '@/components/ui/badge';

const CHECK_STYLE = {
  'Found on official source': 'bg-green-100 text-green-800 border-green-300',
  'MISMATCH - do not use': 'bg-red-100 text-red-800 border-red-300',
  'NOT FOUND - do not use': 'bg-red-100 text-red-800 border-red-300',
  'Could not check': 'bg-amber-100 text-amber-900 border-amber-300',
  'Check on legislation.gov.uk or justice.gov.uk': 'bg-blue-100 text-blue-800 border-blue-300'
};

const STANCE_STYLE = {
  supports: 'bg-green-50 text-green-900 border-green-300',
  against: 'bg-red-50 text-red-900 border-red-300',
  neutral: 'bg-slate-100 text-slate-800 border-slate-300'
};

export function canSave(authority = {}) {
  return !/^(NOT FOUND|MISMATCH)/.test(String(authority.official_check || ''));
}

export function CheckBadge({ label }) {
  if (!label) return null;
  return (
    <Badge variant="outline" className={CHECK_STYLE[label] || 'bg-amber-100 text-amber-900 border-amber-300'}>
      {label}
    </Badge>
  );
}

export function StanceBadge({ stance }) {
  const value = stance || 'neutral';
  const text = value === 'supports' ? 'Supports us' : value === 'against' ? 'Against us' : 'Neutral';
  return (
    <Badge variant="outline" className={STANCE_STYLE[value] || STANCE_STYLE.neutral}>
      {text}
    </Badge>
  );
}