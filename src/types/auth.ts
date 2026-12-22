export interface CurrentUser {
  id: string;
  name: string | null;
  profileCompleted: boolean;
  missingFields: string[];
}

export interface CsrfTokenResponse {
  headerName: string;
  token: string;
}

export interface RefreshTokenResponse {
  accessToken: string;
}
