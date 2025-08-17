import React from 'react';
import { LoadingSpinnerProps } from '@/lib/types';
import { clsx } from 'clsx';

const sizeClasses = {
  sm: 'h-4 w-4',
  md: 'h-6 w-6', 
  lg: 'h-8 w-8',
};

export function LoadingSpinner({ size = 'md', className }: LoadingSpinnerProps) {
  return (
    <div
      className={clsx(
        'spinner',
        sizeClasses[size],
        className
      )}
    />
  );
}

export default LoadingSpinner;