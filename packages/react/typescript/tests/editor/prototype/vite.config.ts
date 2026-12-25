import { resolve } from 'node:path';
import { defineConfig, mergeConfig } from 'vite';
import showcase from '../../../showcase/vite.config.ts';

// Exercise the real compiled Learning host. Keep its contexts and history singletons.
const editor = resolve(import.meta.dirname, '../../../dist/lessons/editor');
export default mergeConfig(
    showcase,
    defineConfig({
        build: { outDir: resolve(import.meta.dirname, 'dist') },
        plugins: [
            {
                name: 'native-slide-prototype',
                enforce: 'pre',
                resolveId(source, importer) {
                    if (
                        importer === resolve(editor, 'PuckSlideEditor.js') &&
                        source === './PuckCanvasAdapter.js'
                    )
                        return resolve(import.meta.dirname, 'NativeSlideCanvas.tsx');
                    if (
                        importer?.startsWith(import.meta.dirname + '/') &&
                        source.startsWith('../../../src/lessons/editor/')
                    )
                        return resolve(
                            import.meta.dirname,
                            source.replace('../../../src/', '../../../dist/'),
                        );
                    return null;
                },
                generateBundle() {
                    const ids = [...this.getModuleIds()];
                    if (
                        !ids.includes(resolve(import.meta.dirname, 'NativeSlideCanvas.tsx')) ||
                        ids.includes(resolve(editor, 'PuckCanvasAdapter.js'))
                    )
                        this.error('Expected the isolated native lesson canvas.');
                },
            },
        ],
    }),
);
