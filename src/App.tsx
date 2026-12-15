/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { Suspense, useCallback } from 'react';
import { useShallow } from 'zustand/react/shallow';
import { useErpStore } from './erp/store/useErpStore';
import { defaultRouteForRole } from './erp/config/permissions';
import { renderErpRoute } from './erp/config/routes';
import { AuthFlow } from './erp/components/auth/AuthFlow';
import { AppShell } from './erp/components/layout/AppShell';
import { ErrorBoundary } from './erp/components/system/ErrorBoundary';
import { RouteLoadingFallback } from './erp/components/system/RouteLoadingFallback';

export default function App(): React.ReactElement {
  const { user, activeRoute, setRoute } = useErpStore(
    useShallow((s) => ({
      user: s.user,
      activeRoute: s.activeRoute,
      setRoute: s.setRoute,
    }))
  );

  const handleResetToHome = useCallback(() => {
    if (user) {
      setRoute(defaultRouteForRole(user.role));
    }
  }, [user, setRoute]);

  if (!user) {
    return (
      <ErrorBoundary scope="Authentication">
        <AuthFlow />
      </ErrorBoundary>
    );
  }

  return (
    <AppShell>
      <ErrorBoundary
        scope={`Route (${activeRoute})`}
        resetKey={activeRoute}
        onResetHome={handleResetToHome}
      >
        <Suspense fallback={<RouteLoadingFallback />}>
          {renderErpRoute(activeRoute)}
        </Suspense>
      </ErrorBoundary>
    </AppShell>
  );
}
