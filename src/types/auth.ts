export interface CurrentUser {
  id: string;
  name: string | null;
  profileCompleted: boolean;
  missingFields: string[];
  age?: number | null;
  gender?: string | null;
  profession?: string | null;
  interests?: string[] | null;
}

export interface CsrfTokenResponse {
  headerName: string;
  token: string;
}

export interface RefreshTokenResponse {
  accessToken: string;
}
