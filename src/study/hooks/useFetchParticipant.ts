import { useQuery } from '@tanstack/react-query';
import { useStudy } from './useStudy';
import { StudyParticipantReadWithCondition } from '../../types/rssa-types/particpants.types';
import { useParticipant } from '../../auth';

export const useFetchParticipant = () => {
	const { studyApi } = useStudy();
	const { jwt } = useParticipant();

	return useQuery<StudyParticipantReadWithCondition>({
		queryKey: ['participant', 'me', jwt],
		queryFn: async () => {
			if (jwt && studyApi.getJwt() !== jwt) {
				studyApi.setJwt(jwt);
			}
			return await studyApi.get<StudyParticipantReadWithCondition>('participants/me');
		},
		enabled: Boolean(studyApi && jwt),
		staleTime: Infinity,
		retry: false,
	});
};
