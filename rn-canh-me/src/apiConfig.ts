declare const __DEV__: boolean;
import {RELEASE_API_BASE_URL} from './apiConfig.generated';

const LOCAL_API_BASE_URL = 'http://localhost:4000';

function cleanBaseUrl(value: string) {
  return value.replace(/\/+$/, '');
}

export const API_BASE_URL = __DEV__
  ? cleanBaseUrl(LOCAL_API_BASE_URL)
  : cleanBaseUrl(RELEASE_API_BASE_URL);

export const API_BASE_URLS = __DEV__
  ? [cleanBaseUrl(LOCAL_API_BASE_URL), cleanBaseUrl(RELEASE_API_BASE_URL)]
  : [cleanBaseUrl(RELEASE_API_BASE_URL)];
