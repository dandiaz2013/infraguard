import React from 'react';
import { Badge } from '@/components/ui/badge';

export default function ApplicationMatrix({ points, applications }) {
  const rows = points.filter((point) => point.status !== 'Dismissed');
  if (!applications.length || !rows.length) {
    return <p className="text-xs text-slate-500">Add an application and a point to see the table.</p>;
  }

  return (
    <div className="overflow-x-auto">
      <table className="w-full border-collapse text-xs">
        <thead>
          <tr>
            <th className="border bg-slate-100 p-2 text-left font-semibold">Point</th>
            {applications.map((application) => (
              <th key={application.id} className="border bg-slate-100 p-2 text-left font-semibold">
                {application.title}
                <span className="block font-normal text-slate-500">{application.outcome}</span>
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((point) => (
            <tr key={point.id}>
              <td className="border p-2 align-top">
                <span className="font-medium text-slate-900">{point.title}</span>
                <Badge variant="outline" className="ml-1">{point.status}</Badge>
              </td>
              {applications.map((application) => {
                const link = (point.application_links || []).find((item) => item.application_id === application.id);
                const state = link?.state || 'Not raised';
                return (
                  <td key={application.id} className="border p-2 align-top">
                    <span className={state === 'Not raised' ? 'text-slate-400' : 'text-slate-800'}>{state}</span>
                    {link?.paragraph && <span className="block text-slate-500">para {link.paragraph}</span>}
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}