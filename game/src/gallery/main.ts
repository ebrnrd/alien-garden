import { mount } from 'svelte';
import '../design/base.css';
import { fitText } from '../design/text.ts';
import Gallery from './Gallery.svelte';

await fitText();
mount(Gallery, { target: document.getElementById('page')! });
