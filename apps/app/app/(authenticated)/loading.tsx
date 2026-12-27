import { PageLoading } from './components/shell/loading-parts';

/**
 * One loading screen that knows which page is coming. Sections with pages
 * inside them (Inbox, Settings…) re-export this file: without their own copy,
 * a tap from the list to the page inside shows nothing until it has loaded.
 */
const Loading = () => <PageLoading />;

export default Loading;
