import React, { Component, ErrorInfo, ReactNode } from 'react';
import { AlertTriangle, RefreshCw, Home } from 'lucide-react';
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
  retryCount: number;
}

export class ReactErrorBoundary extends Component<Props, State> {
  private retryTimeout: NodeJS.Timeout | null = null;

  constructor(props: Props) {
    super(props);
    this.state = {
      hasError: false,
      error: null,
      errorInfo: null,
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
    console.error('ReactErrorBoundary caught an error:', error, errorInfo);
    
    this.setState({
      error,
      errorInfo
    });

    // Check if it's a React rendering error
    if (error.message.includes('Minified React error') || 
        error.message.includes('React error #306') ||
        error.message.includes('Element type is invalid') ||
        error.message.includes('Cannot read properties of undefined')) {
      console.log('Detected React rendering error, will retry automatically');
      this.scheduleRetry();
    }
  }

  componentDidMount() {
    // Listen for online events to retry
    window.addEventListener('online', this.handleOnline);
  }

  componentWillUnmount() {
    window.removeEventListener('online', this.handleOnline);
    if (this.retryTimeout) {
      clearTimeout(this.retryTimeout);
    }
  }

  handleOnline = () => {
    if (this.state.hasError) {
      console.log('Connection restored, retrying after React error...');
      this.handleRetry();
    }
  };

  scheduleRetry = () => {
    if (this.retryTimeout) {
      clearTimeout(this.retryTimeout);
    }

    const delay = Math.min(1000 * Math.pow(2, this.state.retryCount), 5000); // Exponential backoff, max 5s
    
    this.retryTimeout = setTimeout(() => {
      this.handleRetry();
    }, delay);
  };

  handleRetry = () => {
    if (this.state.retryCount >= 3) {
      console.log('Max retry attempts reached for React error');
      return;
    }

    console.log(`Retrying after React error (attempt ${this.state.retryCount + 1})`);
    
    this.setState(prevState => ({
      hasError: false,
      error: null,
      errorInfo: null,
      retryCount: prevState.retryCount + 1
    }));

    // Force reload the page to clear any cached component errors
    if (this.state.retryCount >= 2) {
      window.location.reload();
    }
  };

  handleManualRetry = () => {
    this.setState({ retryCount: 0 });
    this.handleRetry();
  };

  handleGoHome = () => {
    window.location.href = '/';
  };

  handleRefresh = () => {
    window.location.reload();
  };

  render() {
    if (this.state.hasError) {
      if (this.props.fallback) {
        return this.props.fallback;
      }

      const isReactError = this.state.error?.message.includes('Minified React error') ||
                          this.state.error?.message.includes('React error #306') ||
                          this.state.error?.message.includes('Element type is invalid');

      return (
        <Card className="w-full max-w-md mx-auto mt-8">
          <CardHeader className="text-center">
            <div className="mx-auto mb-4 w-12 h-12 bg-red-100 rounded-full flex items-center justify-center">
              <AlertTriangle className="w-6 h-6 text-red-600" />
            </div>
            <CardTitle className="text-lg">
              {isReactError ? 'Page Loading Issue' : 'Something went wrong'}
            </CardTitle>
            <CardDescription>
              {isReactError ? (
                'This page is having trouble loading. This often happens when switching between online and offline mode.'
              ) : (
                'An unexpected error occurred while loading this page.'
              )}
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="text-sm text-muted-foreground">
              {this.state.retryCount > 0 && (
                <p>Attempting to fix the issue... ({this.state.retryCount}/3)</p>
              )}
            </div>

            <div className="flex flex-col gap-2">
              {this.state.retryCount < 3 && (
                <Button 
                  onClick={this.handleManualRetry}
                  className="w-full"
                >
                  <RefreshCw className="w-4 h-4 mr-2" />
                  Try Loading Again
                </Button>
              )}
              
              <Button 
                variant="outline" 
                onClick={this.handleGoHome}
                className="w-full"
              >
                <Home className="w-4 h-4 mr-2" />
                Go Home
              </Button>
              
              <Button 
                variant="outline" 
                onClick={this.handleRefresh}
                className="w-full"
              >
                <RefreshCw className="w-4 h-4 mr-2" />
                Refresh Page
              </Button>
            </div>

            {isReactError && (
              <div className="text-xs text-muted-foreground">
                <p><strong>💡 This usually happens when:</strong></p>
                <ul className="list-disc list-inside mt-1 space-y-1">
                  <li>Switching between online and offline mode</li>
                  <li>Network connection is slow or unstable</li>
                  <li>Page is still loading in the background</li>
                </ul>
                <p className="mt-2">Try refreshing the page or going back to the main page.</p>
              </div>
            )}
          </CardContent>
        </Card>
      );
    }

    return this.props.children;
  }
}

export default ReactErrorBoundary;
