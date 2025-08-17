// =============================================================================
// API CLIENT FOR BACKEND INTEGRATION
// =============================================================================

import React from 'react';
import axios, { AxiosInstance, AxiosError } from 'axios';
import {
  PlanRequest,
  PlanResponse,
  ExecuteRequest,
  ExecuteResponse,
  HedgeRequest,
  HedgeResponse,
  PayoutRequest,
  PayoutResponse,
  HealthCheckResponse,
  ApiError,
} from './types';
import { API_CONFIG, ERROR_MESSAGES } from './constants';

// =============================================================================
// API CLIENT CLASS
// =============================================================================

class AgentApiClient {
  private client: AxiosInstance;
  private retryCount = 0;

  constructor() {
    this.client = axios.create({
      baseURL: API_CONFIG.baseUrl,
      timeout: API_CONFIG.timeout,
      headers: {
        'Content-Type': 'application/json',
        'Accept': 'application/json',
      },
    });

    this.setupInterceptors();
  }

  private setupInterceptors(): void {
    // Request interceptor
    this.client.interceptors.request.use(
      (config) => {
        // Add request ID for tracking
        config.headers['x-request-id'] = this.generateRequestId();
        
        // Log request in development
        if (process.env.NODE_ENV === 'development') {
          console.log(`API Request: ${config.method?.toUpperCase()} ${config.url}`, {
            data: config.data,
            params: config.params,
          });
        }
        
        return config;
      },
      (error) => {
        return Promise.reject(this.handleError(error));
      }
    );

    // Response interceptor
    this.client.interceptors.response.use(
      (response) => {
        // Log response in development
        if (process.env.NODE_ENV === 'development') {
          console.log(`API Response: ${response.config.method?.toUpperCase()} ${response.config.url}`, {
            status: response.status,
            data: response.data,
          });
        }
        
        return response;
      },
      (error) => {
        return Promise.reject(this.handleError(error));
      }
    );
  }

  private generateRequestId(): string {
    return Math.random().toString(36).substring(2, 15);
  }

  private handleError(error: AxiosError): ApiError {
    const apiError: ApiError = {
      message: ERROR_MESSAGES.UNKNOWN_ERROR,
      code: 'UNKNOWN_ERROR',
      status: 500,
    };

    if (error.response) {
      // Server responded with error status
      apiError.status = error.response.status;
      const responseData = error.response.data as Record<string, unknown>;
      apiError.message = (responseData?.message as string) || error.message;
      apiError.code = (responseData?.code as string) || 'HTTP_ERROR';
      apiError.details = responseData;
    } else if (error.request) {
      // Request was made but no response received
      apiError.message = ERROR_MESSAGES.NETWORK_ERROR;
      apiError.code = 'NETWORK_ERROR';
      apiError.status = 0;
    } else {
      // Something else happened
      apiError.message = error.message || ERROR_MESSAGES.UNKNOWN_ERROR;
      apiError.code = 'CLIENT_ERROR';
    }

    console.error('API Error:', apiError);
    return apiError;
  }

  private async retryRequest<T>(
    request: () => Promise<T>,
    retries: number = API_CONFIG.retryAttempts
  ): Promise<T> {
    try {
      return await request();
    } catch (error) {
      if (retries > 0 && this.shouldRetry(error as ApiError)) {
        console.log(`Retrying request, attempts remaining: ${retries}`);
        await this.delay(API_CONFIG.retryDelay * (API_CONFIG.retryAttempts - retries + 1));
        return this.retryRequest(request, retries - 1);
      }
      throw error;
    }
  }

  private shouldRetry(error: ApiError): boolean {
    // Retry on network errors or 5xx server errors
    return error.code === 'NETWORK_ERROR' || (error.status && error.status >= 500 && error.status < 600) || false;
  }

  private delay(ms: number): Promise<void> {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }

  // =============================================================================
  // PUBLIC API METHODS
  // =============================================================================

  /**
   * Get betting plan with odds and strategy
   */
  async getPlan(request: PlanRequest): Promise<PlanResponse> {
    return this.retryRequest(async () => {
      const response = await this.client.get<PlanResponse>('/api/plan', {
        params: request,
      });
      return response.data;
    });
  }

  /**
   * Execute betting strategy
   */
  async executeBet(request: ExecuteRequest): Promise<ExecuteResponse> {
    return this.retryRequest(async () => {
      const response = await this.client.post<ExecuteResponse>('/api/execute', request);
      return response.data;
    });
  }

  /**
   * Execute hedge strategy
   */
  async executeHedge(request: HedgeRequest): Promise<HedgeResponse> {
    return this.retryRequest(async () => {
      const response = await this.client.post<HedgeResponse>('/api/hedge', request);
      return response.data;
    });
  }

  /**
   * Request payout
   */
  async requestPayout(request: PayoutRequest): Promise<PayoutResponse> {
    return this.retryRequest(async () => {
      const response = await this.client.post<PayoutResponse>('/api/payout', request);
      return response.data;
    });
  }

  /**
   * Check backend health
   */
  async getHealth(): Promise<HealthCheckResponse> {
    const response = await this.client.get<HealthCheckResponse>('/api/health');
    return response.data;
  }

  /**
   * Get available markets
   */
  async getMarkets(): Promise<{ markets: Record<string, unknown>[]; count: number }> {
    return this.retryRequest(async () => {
      const response = await this.client.get('/api/plan/markets');
      return response.data;
    });
  }

  /**
   * Get market details
   */
  async getMarketDetails(marketId: string): Promise<Record<string, unknown>> {
    return this.retryRequest(async () => {
      const response = await this.client.get(`/api/plan/${marketId}/details`);
      return response.data;
    });
  }

  /**
   * Estimate execution costs
   */
  async estimateExecution(request: ExecuteRequest): Promise<Record<string, unknown>> {
    return this.retryRequest(async () => {
      const response = await this.client.post('/api/execute/estimate', request);
      return response.data;
    });
  }

  /**
   * Get execution history
   */
  async getExecutionHistory(): Promise<Record<string, unknown>> {
    return this.retryRequest(async () => {
      const response = await this.client.get('/api/execute/history');
      return response.data;
    });
  }

  /**
   * Get hedge status
   */
  async getHedgeStatus(lzMsgId: string): Promise<Record<string, unknown>> {
    return this.retryRequest(async () => {
      const response = await this.client.get(`/api/hedge/status/${lzMsgId}`);
      return response.data;
    });
  }

  /**
   * Get payout status
   */
  async getPayoutStatus(ccipMessageId: string): Promise<Record<string, unknown>> {
    return this.retryRequest(async () => {
      const response = await this.client.get(`/api/payout/status/${ccipMessageId}`);
      return response.data;
    });
  }

  /**
   * Test API connectivity
   */
  async ping(): Promise<boolean> {
    try {
      await this.getHealth();
      return true;
    } catch (error) {
      return false;
    }
  }
}

// =============================================================================
// SINGLETON INSTANCE
// =============================================================================

export const apiClient = new AgentApiClient();

// =============================================================================
// HOOK FOR API STATE MANAGEMENT
// =============================================================================

export interface UseApiOptions {
  enablePolling?: boolean;
  pollingInterval?: number;
  onError?: (error: ApiError) => void;
  onSuccess?: (data: unknown) => void;
}

export interface UseApiResult<T> {
  data: T | null;
  error: ApiError | null;
  isLoading: boolean;
  isError: boolean;
  isSuccess: boolean;
  refetch: () => Promise<void>;
}

/**
 * Generic hook for API calls with loading and error states
 */
export function useApiCall<T>(
  apiCall: () => Promise<T>,
  dependencies: React.DependencyList = [],
  options: UseApiOptions = {}
): UseApiResult<T> {
  const [state, setState] = React.useState<{
    data: T | null;
    error: ApiError | null;
    isLoading: boolean;
  }>({
    data: null,
    error: null,
    isLoading: true,
  });

  const fetchData = React.useCallback(async () => {
    try {
      setState(prev => ({ ...prev, isLoading: true, error: null }));
      const result = await apiCall();
      setState({
        data: result,
        error: null,
        isLoading: false,
      });
      options.onSuccess?.(result);
    } catch (error) {
      const apiError = error as ApiError;
      setState({
        data: null,
        error: apiError,
        isLoading: false,
      });
      options.onError?.(apiError);
    }
  }, [apiCall, options]);

  React.useEffect(() => {
    fetchData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fetchData, ...dependencies]);

  // Polling setup
  React.useEffect(() => {
    if (options.enablePolling && options.pollingInterval) {
      const interval = setInterval(fetchData, options.pollingInterval);
      return () => clearInterval(interval);
    }
  }, [fetchData, options.enablePolling, options.pollingInterval]);

  return {
    data: state.data,
    error: state.error,
    isLoading: state.isLoading,
    isError: !!state.error,
    isSuccess: !!state.data && !state.error,
    refetch: fetchData,
  };
}

// =============================================================================
// CONVENIENCE HOOKS FOR SPECIFIC ENDPOINTS
// =============================================================================

/**
 * Hook for backend health monitoring
 */
export function useHealthCheck(options: UseApiOptions = {}) {
  return useApiCall<HealthCheckResponse>(
    () => apiClient.getHealth(),
    [],
    {
      enablePolling: true,
      pollingInterval: 30000, // 30 seconds
      ...options,
    }
  );
}

/**
 * Hook for fetching markets
 */
export function useMarkets(options: UseApiOptions = {}) {
  return useApiCall(
    () => apiClient.getMarkets(),
    [],
    options
  );
}

/**
 * Hook for fetching market details
 */
export function useMarketDetails(marketId: string, options: UseApiOptions = {}) {
  return useApiCall(
    () => apiClient.getMarketDetails(marketId),
    [marketId],
    options
  );
}

// =============================================================================
// UTILITY FUNCTIONS
// =============================================================================

/**
 * Create a mock API response for development/testing
 */
export function createMockResponse<T>(data: T, delay: number = 1000): Promise<T> {
  return new Promise((resolve) => {
    setTimeout(() => resolve(data), delay);
  });
}

/**
 * Format API error for display
 */
export function formatApiError(error: ApiError): string {
  if (error.code === 'NETWORK_ERROR') {
    return ERROR_MESSAGES.NETWORK_ERROR;
  }
  
  if (error.status === 400) {
    return error.message || ERROR_MESSAGES.INVALID_AMOUNT;
  }
  
  if (error.status === 404) {
    return 'Resource not found';
  }
  
  if (error.status && error.status >= 500) {
    return ERROR_MESSAGES.API_UNAVAILABLE;
  }
  
  return error.message || ERROR_MESSAGES.UNKNOWN_ERROR;
}

/**
 * Check if API is online
 */
export async function checkApiStatus(): Promise<boolean> {
  try {
    return await apiClient.ping();
  } catch {
    return false;
  }
}

export default apiClient;