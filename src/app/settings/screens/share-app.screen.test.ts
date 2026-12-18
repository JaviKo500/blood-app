import { Sharing } from '@ng-native/device';
import { Brightness } from '@ng-native/expo/brightness';
import { KeepAwake } from '@ng-native/expo/keep-awake';
import { render, screen, userEvent, type FakeFabricNode } from '@ng-native/testing';
import { expect, test, vi } from 'vitest';
import { appConfig } from '../../app.config.ts';
import { DOWNLOAD_URL } from '../../shared/download.shared.ts';
import { ShareAppScreen } from './share-app.screen.ts';

function setup() {
  const share = vi.fn(async () => ({ action: 'sharedAction' }));
  const awake = { activate: vi.fn(async () => {}), deactivate: vi.fn(async () => {}) };
  const light = { get: vi.fn(async () => 0.4), set: vi.fn(async () => {}), restore: vi.fn(async () => {}) };
  const providers = [
    ...appConfig.providers,
    { provide: Sharing.SOURCE, useValue: { share } },
    { provide: KeepAwake.SOURCE, useValue: awake },
    { provide: Brightness.SOURCE, useValue: light },
  ];
  return { share, awake, light, providers };
}

/** Whether anything under these nodes is an SVG path: the code itself. */
const drawsPath = (nodes: readonly FakeFabricNode[]): boolean =>
  nodes.some((node) => node.viewName === 'RNSVGPath' || drawsPath(node.children));

test('draws a code for the download link and says what it carries', async () => {
  const { providers } = setup();
  const { fabric } = await render(ShareAppScreen, { providers });

  expect(screen.getByLabelText('Código QR con el enlace para descargar Tipo+')).toBeTruthy();
  expect(drawsPath(fabric.committed)).toBe(true);
  expect(screen.getByText(/Tus datos no se envían/)).toBeTruthy();
});

test('sends the link through the share sheet, and nothing else', async () => {
  const { share, providers } = setup();
  await render(ShareAppScreen, { providers });

  await userEvent.setup().press(screen.getByRole('button', { name: 'Enviar enlace' }));

  expect(share).toHaveBeenCalledWith(expect.objectContaining({ message: `Tipo+ para Android: ${DOWNLOAD_URL}` }));
});

test('keeps the screen on and bright while the code is up, and lets go after', async () => {
  const { awake, light, providers } = setup();
  const { unmount } = await render(ShareAppScreen, { providers });

  expect(awake.activate).toHaveBeenCalledWith('share-app');
  await vi.waitFor(() => expect(light.set).toHaveBeenCalledWith(1));

  unmount();

  await vi.waitFor(() => expect(awake.deactivate).toHaveBeenCalledWith('share-app'));
  await vi.waitFor(() => expect(light.restore).toHaveBeenCalled());
});
