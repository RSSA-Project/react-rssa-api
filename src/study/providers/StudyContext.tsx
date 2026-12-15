import React, { ReactNode, useEffect, useMemo } from 'react';
import { RssaClient } from '../../api';
import { useParticipant } from '../../auth';
import { StudyContext } from './internals/StudyContextInternals';

interface StudyProviderProps {
	config: {
		apiUrlBase: string;
		apiKeyId: string;
		apiKeySecret: string;
		studyId: string;
	};
	onUnauthorized?: () => void;
	children: ReactNode;
}

export const StudyProvider: React.FC<StudyProviderProps> = ({ config, onUnauthorized, children }) => {
	const { apiUrlBase, apiKeyId, apiKeySecret, studyId } = config;
	const { jwt, setJwt } = useParticipant();

	const studyApi = useMemo(() => {
		const client = new RssaClient(apiUrlBase, apiKeyId, apiKeySecret, studyId);
		client.setJwt(jwt);
		return client;
	}, [apiUrlBase, apiKeyId, apiKeySecret, studyId]);

	if (studyApi.getJwt() !== jwt) {
		studyApi.setJwt(jwt);
	}

	useEffect(() => {
		studyApi.setOnUnauthorized(() => {
			setJwt(null);
			onUnauthorized?.();
		});
		return () => studyApi.setOnUnauthorized(null);
	}, [studyApi, setJwt, onUnauthorized]);

	const value = useMemo(() => ({ studyApi }), [studyApi]);

	return <StudyContext.Provider value={value}>{children}</StudyContext.Provider>;
};
