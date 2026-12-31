import React from 'react';
import { useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { base44 } from '@/api/base44Client';
import { Button } from '@/components/ui/button';
import { Play, ArrowRight } from 'lucide-react';

// The way into the guided flow. It shows where the user got to, so nothing is lost if they
// closed the app.

export default function RunCaseButton({ matterId, className = '', size = 'default' }) {
  const navigate = useNavigate();

  const { data: flow } = useQuery({
    queryKey: ['caseFlow', matterId],
    queryFn: async () => {
      const page = await base44.entities.CaseFlow.filter(
        { matter_id: matterId },
        { sort: '-created_date', limit: 1 }
      );
      return (page.items || [])[0] || null;
    },
    enabled: Boolean(matterId),
  });

  const open = (event) => {
    event.preventDefault();
    event.stopPropagation();
    navigate(`/CaseFlow?matter=${matterId}`);
  };

  return (
    <Button
      size={size}
      onClick={open}
      className={`bg-amber-600 text-white hover:bg-amber-700 ${className}`}
    >
      {flow ? (
        <>
          <ArrowRight className="mr-2 h-4 w-4" />
          Continue - step {flow.current_step || 1} of 10
        </>
      ) : (
        <>
          <Play className="mr-2 h-4 w-4" />
          Run my case
        </>
      )}
    </Button>
  );
}