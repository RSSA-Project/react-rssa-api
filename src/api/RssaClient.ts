export interface RssaClientInterface {
	setJwt(token: string | null): void;
	getJwt(): string | null;
	setOnUnauthorized(handler: (() => void) | null): void;

	get<T>(path: string): Promise<T>;
	post<TBody, TResponse>(path: string, data: TBody, options?: RequestInit): Promise<TResponse>;
	patch<TBody, TResponse>(path: string, data: TBody): Promise<TResponse>;
}

export class ApiError extends Error {
	public status: number;
	public body: any;
	public url: string;

	constructor(message: string, status: number, body: any, url: string) {
		super(message);
		this.name = 'ApiError';
		this.status = status;
		this.body = body;
		this.url = url;
	}
}

class RssaClient implements RssaClientInterface {
	private apiUrlBase: string;
	private apiKeyId: string;
	private apiKeySecret: string;
	private studyId: string;
	private jwt: string | null = null;
	private onUnauthorized: (() => void) | null = null;
	private isHandlingUnauthorized = false;

	constructor(
		apiUrlBase: string,
		apiKeyId: string,
		apiKeySecret: string,
		studyId: string,
		onUnauthorized?: () => void
	) {
		this.apiUrlBase = apiUrlBase;
		this.apiKeyId = apiKeyId;
		this.apiKeySecret = apiKeySecret;
		this.studyId = studyId;
		this.onUnauthorized = onUnauthorized ?? null;
	}

	public setJwt(token: string | null): void {
		this.jwt = token;
		if (token) {
			this.isHandlingUnauthorized = false;
		}
	}

	public getJwt(): string | null {
		return this.jwt;
	}

	public setOnUnauthorized(handler: (() => void) | null): void {
		this.onUnauthorized = handler;
	}

	public getStudyId(): string {
		return this.studyId;
	}

	private buildUrl(path: string): string {
		const base = this.apiUrlBase.replace(/\/+$/, '');
		const cleanPath = path.replace(/^\/+/, '');
		return `${base}/${cleanPath}`;
	}

	private async getHeaders(): Promise<Record<string, string>> {
		const headers: Record<string, string> = {
			'Content-Type': 'application/json',
			'X-Api-Key-Id': this.apiKeyId,
			'X-Api-Key-Secret': this.apiKeySecret,
		};

		if (this.jwt) {
			headers['Authorization'] = `Bearer ${this.jwt}`;
		}
		return headers;
	}

	/**
	 * Handles API response errors by reading the body, throwing a structured error,
	 * and preventing stream consumption of the main response body if possible.
	 * @param response The fetch Response object.
	 * @param url The request URL for logging.
	 * #param hadParticipantToken Flag to see if request was authorized.
	 */
	private async handleError(response: Response, url: string, hadParticipantToken: boolean): Promise<void> {
		const errorStatus = response.status;
		let errorBody: any = null;

		try {
			errorBody = await response.clone().json();
		} catch (e) {
			errorBody = await response
				.clone()
				.text()
				.catch(() => 'No response body');
		}

		if (errorStatus === 401 && hadParticipantToken && this.onUnauthorized && !this.isHandlingUnauthorized) {
			this.isHandlingUnauthorized = true;
			this.jwt = null;
			this.onUnauthorized();
		}

		const error = new ApiError(
			`Request failed: ${errorStatus} ${response.statusText}`,
			errorStatus,
			errorBody,
			url
		);
		throw error;
	}

	/**
	 * Executes the fetch request and handles success/error parsing.
	 * @param url The full request URL.
	 * @param options Fetch options (method, headers, body).
	 */
	private async executeRequest<T>(url: string, options: RequestInit, hadParticipantToken: boolean): Promise<T> {
		const response = await fetch(url, options);

		if (!response.ok) {
			await this.handleError(response, url, hadParticipantToken);
			throw new Error('Request failed unexpectedly.');
		}

		if (response.status === 204) {
			return null as T;
		}

		return await response.json();
	}

	public async get<T>(path: string): Promise<T> {
		const url = `${this.apiUrlBase}${path}`;
		const hadToken = Boolean(this.jwt);
		const headers = await this.getHeaders();
		return await this.executeRequest<T>(url, { method: 'GET', headers }, hadToken);
	}

	public async post<TBody, TResponse>(path: string, data: TBody, customOptions?: RequestInit): Promise<TResponse> {
		const url = `${this.apiUrlBase}${path}`;
		const hadToken = Boolean(this.jwt);
		const headers = await this.getHeaders();
		return await this.executeRequest<TResponse>(
			url,
			{
				method: 'POST',
				headers,
				body: JSON.stringify(data),
				...customOptions,
			},
			hadToken
		);
	}

	public async patch<TBody, TResponse>(path: string, data: TBody): Promise<TResponse> {
		const url = `${this.apiUrlBase}${path}`;
		const hadToken = Boolean(this.jwt);
		const headers = await this.getHeaders();
		return await this.executeRequest<TResponse>(
			url,
			{
				method: 'PATCH',
				headers,
				body: JSON.stringify(data),
			},
			hadToken
		);
	}
}

export default RssaClient;
