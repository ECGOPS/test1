import React, { Component, ErrorInfo, ReactNode } from 'react';
import { AlertTriangle, RefreshCw, Wifi, WifiOff } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';

interface Props {
  children: ReactNode;
  fallback?: ReactNode;
}

interface State {
  hasError: boolean;
  error: Error | null;
  errorInfo: ErrorInfo | null;
  isOnline: boolean;
  retryCount: number;
}

export class ModuleErrorBoundary extends Component<Props, State> {
  private retryTimeout: NodeJS.Timeout | null = null;

  constructor(props: Props) {
    super(props);
    this.state = {
      hasError: false,
      error: null,
      errorInfo: null,
      isOnline: navigator.onLine,
      retryCount: 0
    };
  }

  static getDerivedStateFromError(error: Error): Partial<State> {
    return {
      hasError: true,
      error
    };
  }

  componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error('ModuleErrorBoundary caught an error:', error, errorInfo);
    
    this.setState({
      error,
      errorInfo
    });

    // Check if it's a module loading error or React rendering error
    if (error.message.includes('Failed to fetch dynamically imported module') || 
        error.message.includes('Loading chunk') ||
        error.message.includes('Loading CSS chunk') ||
        error.message.includes('Minified React error') ||
        error.message.includes('React error #306')) {
      console.log('Detected module loading or React rendering error, will retry automatically');
      this.scheduleRetry();
    }
  }

  componentDidMount() {
    window.addEventListener('online', this.handleOnline);
    window.addEventListener('offline', this.handleOffline);
  }

  componentWillUnmount() {
    window.removeEventListener('online', this.handleOnline);
    window.removeEventListener('offline', this.handleOffline);
    if (this.retryTimeout) {
      clearTimeout(this.retryTimeout);
    }
  }

  handleOnline = () => {
    this.setState({ isOnline: true });
    // Auto-retry when back online
    if (this.state.hasError) {
      this.handleRetry();
    }
  };

  handleOffline = () => {
    this.setState({ isOnline: false });
  };

  scheduleRetry = () => {
    if (this.retryTimeout) {
      clearTimeout(this.retryTimeout);
    }

    const delay = Math.min(1000 * Math.pow(2, this.state.retryCount), 10000); // Exponential backoff, max 10s
    
    this.retryTimeout = setTimeout(() => {
      this.handleRetry();
    }, delay);
  };

  handleRetry = () => {
    if (this.state.retryCount >= 3) {
      console.log('Max retry attempts reached');
      return;
    }

    console.log(`Retrying module load (attempt ${this.state.retryCount + 1})`);
    
    this.setState(prevState => ({
      hasError: false,
      error: null,
      errorInfo: null,
      retryCount: prevState.retryCount + 1
    }));

    // Force reload the page to clear any cached module errors
    if (this.state.retryCount >= 2) {
      window.location.reload();
    }
  };

  handleManualRetry = () => {
    this.setState({ retryCount: 0 });
    this.handleRetry();
  };

  handleRefresh = () => {
    window.location.reload();
  };

  render() {
    if (this.state.hasError) {
      if (this.props.fallback) {
        return this.props.fallback;
      }

      const isModuleError = this.state.error?.message.includes('Failed to fetch dynamically imported module') ||
                           this.state.error?.message.includes('Loading chunk') ||
                           this.state.error?.message.includes('Loading CSS chunk');

      return (
        <Card className="w-full max-w-md mx-auto mt-8">
          <CardHeader className="text-center">
            <div className="mx-auto mb-4 w-12 h-12 bg-red-100 rounded-full flex items-center justify-center">
              {isModuleError ? (
                <WifiOff className="w-6 h-6 text-red-600" />
              ) : (
                <AlertTriangle className="w-6 h-6 text-red-600" />
              )}
            </div>
            <CardTitle className="text-lg">
              {isModuleError ? 'Page Not Available' : 'Something went wrong'}
            </CardTitle>
            <CardDescription>
              {isModuleError ? (
                this.state.isOnline ? (
                  'This page is temporarily unavailable. This might be due to a slow connection or the page is still loading.'
                ) : (
                  'You are currently offline. Some pages may not be available until you reconnect to the internet.'
                )
              ) : (
                'An unexpected error occurred while loading this page.'
              )}
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {isModuleError && (
              <div className="text-sm text-muted-foreground">
                {this.state.retryCount > 0 && (
                  <p>Attempting to load the page... ({this.state.retryCount}/3)</p>
                )}
                {!this.state.isOnline && (
                  <p className="text-amber-600">💡 <strong>Tip:</strong> Check your internet connection and try again.</p>
                )}
              </div>
            )}

            <div className="flex flex-col gap-2">
              {this.state.retryCount < 3 && (
                <Button 
                  onClick={this.handleManualRetry}
                  className="w-full"
                  disabled={!this.state.isOnline}
                >
                  <RefreshCw className="w-4 h-4 mr-2" />
                  {this.state.isOnline ? 'Load Page Again' : 'Waiting for internet connection...'}
                </Button>
              )}
              
              <Button 
                variant="outline" 
                onClick={this.handleRefresh}
                className="w-full"
              >
                <RefreshCw className="w-4 h-4 mr-2" />
                Refresh Page
              </Button>
            </div>

            {!this.state.isOnline && (
              <div className="flex items-center gap-2 text-sm text-amber-600 bg-amber-50 p-3 rounded-lg">
                <WifiOff className="w-4 h-4" />
                <span>You're offline right now. Some pages may not be available until you reconnect.</span>
              </div>
            )}

            {this.state.isOnline && isModuleError && (
              <div className="text-xs text-muted-foreground">
                <p><strong>💡 Having trouble?</strong> Try these simple steps:</p>
                <ul className="list-disc list-inside mt-1 space-y-1">
                  <li>Check your internet connection</li>
                  <li>Refresh the page</li>
                  <li>Go back to the main page and try again</li>
                </ul>
              </div>
            )}
          </CardContent>
        </Card>
      );
    }

    return this.props.children;
  }
}

export default ModuleErrorBoundary;
