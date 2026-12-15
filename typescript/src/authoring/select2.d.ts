declare module 'select2/dist/js/select2' {
    import type jQuery from 'jquery';

    export default function attachSelect2(root: Window, instance: typeof jQuery): typeof jQuery;
}
