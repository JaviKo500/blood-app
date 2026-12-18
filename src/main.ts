// Expo's runtime: its fetch, whose response streams a body, and URL, TextDecoderStream and
// structuredClone. Metro runs it before this file only when something imports it, and nothing
// else does in a release build, which would then get React Native's fetch, with no body.
import 'expo';
import { AppRegistry, Image, Platform, processColor } from 'react-native';
import { mount } from '@ng-native/platform';
import { currentConditions, deviceTokens, watchConditions } from '@ng-native/device';
import { getFabricUIManager, registerPlatformComponents } from '@ng-native/fabric';
import { registerExpoUiViews, registerExpoView, registerExpoViews } from '@ng-native/expo';
import { App } from './app/app.ts';
import { appConfig } from './app/app.config.ts';

registerPlatformComponents(Platform.OS);
// SwiftUI and Compose controls from @expo/ui, such as the theme picker in settings.
registerExpoUiViews(Platform.OS);
// Compose's TextButton, for the Material 3 dialog in settings: @expo/ui's name table leaves it out.
if (Platform.OS === 'android') {
  registerExpoView('ui-text-button', 'ExpoUI', { viewName: 'TextButton', yieldsToComponents: true });
}

// The camera that reads another phone's QR code, in "Escanear".
registerExpoViews('expo-camera');

AppRegistry.registerRunnable('main', ({ rootTag }) => {
  const app = mount(Number(rootTag), App, getFabricUIManager(), {
    // Colours, as the integers the platform wants.
    processColor,
    // What `@media` resolves against. Without it every media query is false and a responsive
    // layout renders as its smallest case.
    conditions: currentConditions(),
    // Values only the device knows - the hairline width, which is a third of a point on a 3x
    // screen. Without it `1px` is what you get, and that is a visibly fat divider.
    tokens: deviceTokens(),
    // Turns a `require('./x.png')` into something native can load. Without it images are blank.
    resolveAssetSource: (value) => Image.resolveAssetSource(value as never),
    ...appConfig,
  });

  // Re-resolves the conditions when the device rotates or the theme changes. A rotation dirties
  // no component and no binding, so without this nothing re-renders and `dark:` stops following
  // the system switch.
  const stopWatching = watchConditions(app.engine);
  app.applicationRef.onDestroy(stopWatching);
});
