/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { Suspense, lazy } from 'react';
import { getManifest } from '@config';
import BrickStudio from '@/features/effects/BrickStudio';

const ClothingStudio = lazy(() => import('./ClothingStudio'));

const manifest = getManifest();

const App: React.FC = () => {
  if (manifest.copy.brickStudio) return <BrickStudio />;
  return (
    <Suspense fallback={null}>
      <ClothingStudio />
    </Suspense>
  );
};

export default App;
