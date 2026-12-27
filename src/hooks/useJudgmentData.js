import { useQuery } from '@tanstack/react-query';
import { base44 } from '@/api/base44Client';

// Everything the analyzer reads for one matter, in one place.
export default function useJudgmentData(matterId) {
  const query = useQuery({
    queryKey: ['judgment-analyzer', matterId],
    enabled: Boolean(matterId),
    queryFn: async () => {
      const [judgments, reviews, points, applications] = await Promise.all([
        base44.entities.CaseFileDocument.filter(
          { matter_id: matterId, category: 'Judgments' },
          { sort: '-created_date', limit: 100 }
        ),
        base44.entities.JudgmentReview.filter({ matter_id: matterId }, { limit: 200 }),
        base44.entities.JudgmentPoint.filter({ matter_id: matterId }, { sort: '-created_date', limit: 500 }),
        base44.entities.ApplicationRecord.filter({ matter_id: matterId }, { sort: 'date_made', limit: 100 }),
      ]);
      return {
        judgments: judgments.items || [],
        reviews: reviews.items || [],
        points: points.items || [],
        applications: applications.items || [],
      };
    },
  });

  const data = query.data || { judgments: [], reviews: [], points: [], applications: [] };
  return { ...data, isLoading: query.isLoading, reload: query.refetch };
}