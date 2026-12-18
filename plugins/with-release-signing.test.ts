import { createRequire } from 'node:module';
import { describe, expect, it } from 'vitest';

const require = createRequire(import.meta.url);
const { applyReleaseSigning } = require('./with-release-signing.js') as {
  applyReleaseSigning(gradle: string): string;
};

// The part of the build.gradle that expo prebuild generates and the plugin rewrites.
const generated = `
android {
    signingConfigs {
        debug {
            storeFile file('debug.keystore')
        }
    }
    buildTypes {
        debug {
            signingConfig signingConfigs.debug
        }
        release {
            // Caution! In production, you need to generate your own keystore file.
            signingConfig signingConfigs.debug
            minifyEnabled enableMinifyInReleaseBuilds
        }
    }
}
`;

describe('applyReleaseSigning', () => {
  it('adds a release signing config read from the signing folder', () => {
    const gradle = applyReleaseSigning(generated);

    expect(gradle).toContain("rootProject.file('../signing/release-signing.properties')");
    expect(gradle).toMatch(/signingConfigs\s*\{[\s\S]*release\s*\{[\s\S]*storePassword signing\['storePassword'\]/);
  });

  it('signs the release build with it and leaves the debug build alone', () => {
    const gradle = applyReleaseSigning(generated);
    const buildTypes = gradle.slice(gradle.indexOf('buildTypes'));

    expect(buildTypes).toMatch(/debug\s*\{\s*signingConfig signingConfigs\.debug/);
    expect(buildTypes).toMatch(/release\s*\{[\s\S]*signingConfig rootProject[^\n]*\? signingConfigs\.release : signingConfigs\.debug/);
  });

  it('changes nothing when it runs again on its own output', () => {
    const once = applyReleaseSigning(generated);

    expect(applyReleaseSigning(once)).toBe(once);
  });

  it('fails instead of leaving the debug key when the file has another shape', () => {
    expect(() => applyReleaseSigning('android { }')).toThrow(/build\.gradle/);
  });
});
