// Generated lesson model closure. Run yarn lesson-editor:contracts; do not edit.
type ApiPhilosophySharedTypeShape72 = {
    /**
     * Marginbottom
     */
    marginBottom?: number | string | null | undefined;
    /**
     * Marginend
     */
    marginEnd?: number | string | null | undefined;
    /**
     * Marginlg
     */
    marginLg?: string | null | undefined;
    /**
     * Marginmd
     */
    marginMd?: string | null | undefined;
    /**
     * Marginsm
     */
    marginSm?: string | null | undefined;
    /**
     * Marginstart
     */
    marginStart?: number | string | null | undefined;
    /**
     * Margintop
     */
    marginTop?: number | string | null | undefined;
    /**
     * Marginxl
     */
    marginXl?: string | null | undefined;
    /**
     * Marginxxl
     */
    marginXxl?: string | null | undefined;
};
type ApiPhilosophySharedTypeShape73 = {
    /**
     * Overflow
     */
    overflow?: 'visible' | 'hidden' | 'auto' | 'scroll' | null | undefined;
    /**
     * Overflowx
     */
    overflowX?: 'visible' | 'hidden' | 'auto' | 'scroll' | null | undefined;
    /**
     * Overflowy
     */
    overflowY?: 'visible' | 'hidden' | 'auto' | 'scroll' | null | undefined;
    /**
     * Paddingbottom
     */
    paddingBottom?: number | string | null | undefined;
    /**
     * Paddingend
     */
    paddingEnd?: number | string | null | undefined;
    /**
     * Paddinglg
     */
    paddingLg?: string | null | undefined;
    /**
     * Paddingmd
     */
    paddingMd?: string | null | undefined;
    /**
     * Paddingsm
     */
    paddingSm?: string | null | undefined;
    /**
     * Paddingstart
     */
    paddingStart?: number | string | null | undefined;
    /**
     * Paddingtop
     */
    paddingTop?: number | string | null | undefined;
    /**
     * Paddingxl
     */
    paddingXl?: string | null | undefined;
    /**
     * Paddingxxl
     */
    paddingXxl?: string | null | undefined;
    /**
     * Parentid
     */
    parentId?: string | null | undefined;
};
type ApiPhilosophySharedTypeShape74 = {
    /**
     * Maxheight
     */
    maxHeight?: string | null | undefined;
    /**
     * Maxwidth
     */
    maxWidth?: string | null | undefined;
    /**
     * Minheight
     */
    minHeight?: string | null | undefined;
    /**
     * Minwidth
     */
    minWidth?: string | null | undefined;
};
type ApiPhilosophySharedTypeShape75 = {
    /**
     * Background
     */
    background?: 'primary' | 'secondary' | 'success' | 'info' | 'warning' | 'danger' | 'light' | 'dark' | 'body' | 'transparent' | null | undefined;
    /**
     * Border
     */
    border?: 'all' | 'top' | 'bottom' | 'start' | 'end' | 'none' | null | undefined;
    /**
     * Bordercolor
     */
    borderColor?: 'primary' | 'secondary' | 'success' | 'info' | 'warning' | 'danger' | 'light' | 'dark' | null | undefined;
    /**
     * Borderwidth
     */
    borderWidth?: number | null | undefined;
};
type ApiPhilosophySharedTypeShape76 = {
    /**
     * Flexgrow
     */
    flexGrow?: boolean | null | undefined;
    /**
     * Flexshrink
     */
    flexShrink?: boolean | null | undefined;
    /**
     * Fontsize
     */
    fontSize?: number | null | undefined;
    /**
     * Fontweight
     */
    fontWeight?: 'light' | 'normal' | 'medium' | 'semibold' | 'bold' | null | undefined;
};
type ApiPhilosophySharedTypeShape77 = {
    /**
     * Alignself
     */
    alignSelf?: 'auto' | 'start' | 'end' | 'center' | 'baseline' | 'stretch' | null | undefined;
    /**
     * Alignment
     */
    alignment?: 'start' | 'center' | 'end' | null | undefined;
    /**
     * Arialabel
     */
    ariaLabel?: string | null | undefined;
};
type ApiPhilosophySharedTypeShape78 = {
    /**
     * Name
     */
    name: string;
    published_at: string;
    /**
     * Release Id
     */
    release_id: string;
};
type ApiPhilosophySharedTypeObject0<ApiPhilosophySharedTypeInput0> = {
    [ApiPhilosophySharedTypeKey0 in keyof ApiPhilosophySharedTypeInput0]: ApiPhilosophySharedTypeInput0[ApiPhilosophySharedTypeKey0];
};
type ApiPhilosophySharedTypeShape0 = ApiPhilosophySharedTypeObject0<{
    /**
     * Lineheight
     */
    lineHeight?: '1' | 'sm' | 'base' | 'lg' | null | undefined;
} & ApiPhilosophySharedTypeShape72 & ApiPhilosophySharedTypeShape74 & {
    /**
     * Objectposition
     */
    objectPosition?: 'center' | 'top' | 'bottom' | 'left' | 'right' | null | undefined;
    /**
     * Opacity
     */
    opacity?: number | null | undefined;
} & ApiPhilosophySharedTypeShape73>;
type ApiPhilosophySharedTypeShape1 = ApiPhilosophySharedTypeObject0<{
    /**
     * Objectposition
     */
    objectPosition?: 'center' | 'top' | 'bottom' | 'left' | 'right' | null | undefined;
    /**
     * Opacity
     */
    opacity?: number | null | undefined;
} & ApiPhilosophySharedTypeShape73>;
type ApiPhilosophySharedTypeShape2 = {
    /**
     * Display
     */
    display?: 'none' | 'block' | 'inline' | 'inline-block' | 'flex' | 'inline-flex' | 'grid' | null | undefined;
    /**
     * Displayheading
     */
    displayHeading?: number | null | undefined;
    /**
     * Displaylg
     */
    displayLg?: 'none' | 'block' | 'inline' | 'inline-block' | 'flex' | 'inline-flex' | 'grid' | null | undefined;
    /**
     * Displaymd
     */
    displayMd?: 'none' | 'block' | 'inline' | 'inline-block' | 'flex' | 'inline-flex' | 'grid' | null | undefined;
    /**
     * Displaysm
     */
    displaySm?: 'none' | 'block' | 'inline' | 'inline-block' | 'flex' | 'inline-flex' | 'grid' | null | undefined;
    /**
     * Displayxl
     */
    displayXl?: 'none' | 'block' | 'inline' | 'inline-block' | 'flex' | 'inline-flex' | 'grid' | null | undefined;
    /**
     * Displayxxl
     */
    displayXxl?: 'none' | 'block' | 'inline' | 'inline-block' | 'flex' | 'inline-flex' | 'grid' | null | undefined;
};
type ApiPhilosophySharedTypeShape3 = ApiPhilosophySharedTypeObject0<ApiPhilosophySharedTypeShape73>;
type ApiPhilosophySharedTypeShape4 = ApiPhilosophySharedTypeObject0<{
    /**
     * Lineheight
     */
    lineHeight?: '1' | 'sm' | 'base' | 'lg' | null | undefined;
} & ApiPhilosophySharedTypeShape72 & ApiPhilosophySharedTypeShape74 & {
    /**
     * Objectposition
     */
    objectPosition?: 'center' | 'top' | 'bottom' | 'left' | 'right' | null | undefined;
    /**
     * Opacity
     */
    opacity?: number | null | undefined;
}>;
type ApiPhilosophySharedTypeShape5 = ApiPhilosophySharedTypeObject0<{
    /**
     * Lineheight
     */
    lineHeight?: '1' | 'sm' | 'base' | 'lg' | null | undefined;
} & ApiPhilosophySharedTypeShape72 & ApiPhilosophySharedTypeShape74>;
type ApiPhilosophySharedTypeShape6 = ApiPhilosophySharedTypeObject0<ApiPhilosophySharedTypeShape72 & ApiPhilosophySharedTypeShape74>;
type ApiPhilosophySharedTypeShape7 = ApiPhilosophySharedTypeObject0<{
    /**
     * Lineheight
     */
    lineHeight?: '1' | 'sm' | 'base' | 'lg' | null | undefined;
} & ApiPhilosophySharedTypeShape72 & {
    /**
     * Maxheight
     */
    maxHeight?: string | null | undefined;
    /**
     * Maxwidth
     */
    maxWidth?: string | null | undefined;
}>;
type ApiPhilosophySharedTypeShape9 = ApiPhilosophySharedTypeObject0<{
    /**
     * Lineheight
     */
    lineHeight?: '1' | 'sm' | 'base' | 'lg' | null | undefined;
} & ApiPhilosophySharedTypeShape72>;
type ApiPhilosophySharedTypeShape10 = ApiPhilosophySharedTypeObject0<ApiPhilosophySharedTypeShape77 & ApiPhilosophySharedTypeShape75>;
type ApiPhilosophySharedTypeShape11 = {
    /**
     * Paddingbottom
     */
    paddingBottom?: number | string | null | undefined;
    /**
     * Paddingend
     */
    paddingEnd?: number | string | null | undefined;
    /**
     * Paddinglg
     */
    paddingLg?: string | null | undefined;
    /**
     * Paddingmd
     */
    paddingMd?: string | null | undefined;
    /**
     * Paddingsm
     */
    paddingSm?: string | null | undefined;
    /**
     * Paddingstart
     */
    paddingStart?: number | string | null | undefined;
    /**
     * Paddingtop
     */
    paddingTop?: number | string | null | undefined;
    /**
     * Paddingxl
     */
    paddingXl?: string | null | undefined;
    /**
     * Paddingxxl
     */
    paddingXxl?: string | null | undefined;
};
type ApiPhilosophySharedTypeShape12 = ApiPhilosophySharedTypeObject0<ApiPhilosophySharedTypeShape75>;
type ApiPhilosophySharedTypeShape13 = {
    /**
     * Textcolor
     */
    textColor?: 'primary' | 'secondary' | 'success' | 'danger' | 'warning' | 'info' | 'light' | 'dark' | 'body' | 'muted' | 'white' | null | undefined;
    /**
     * Textdecoration
     */
    textDecoration?: 'none' | 'underline' | 'line-through' | null | undefined;
    /**
     * Texttransform
     */
    textTransform?: 'lowercase' | 'uppercase' | 'capitalize' | null | undefined;
    /**
     * Textwrap
     */
    textWrap?: 'wrap' | 'nowrap' | 'break' | null | undefined;
};
type ApiPhilosophySharedTypeShape14 = ApiPhilosophySharedTypeObject0<ApiPhilosophySharedTypeShape76 & {
    /**
     * Heightvalue
     */
    heightValue?: 'auto' | '25' | '50' | '75' | '100' | null | undefined;
}>;
type ApiPhilosophySharedTypeShape15 = {
    /**
     * Overflow
     */
    overflow?: 'visible' | 'hidden' | 'auto' | 'scroll' | null | undefined;
    /**
     * Overflowx
     */
    overflowX?: 'visible' | 'hidden' | 'auto' | 'scroll' | null | undefined;
    /**
     * Overflowy
     */
    overflowY?: 'visible' | 'hidden' | 'auto' | 'scroll' | null | undefined;
};
type ApiPhilosophySharedTypeShape16 = ApiPhilosophySharedTypeObject0<ApiPhilosophySharedTypeShape76>;
type ApiPhilosophySharedTypeShape17 = {
    /**
     * Fontsize
     */
    fontSize?: number | null | undefined;
    /**
     * Fontweight
     */
    fontWeight?: 'light' | 'normal' | 'medium' | 'semibold' | 'bold' | null | undefined;
    /**
     * Heightvalue
     */
    heightValue?: 'auto' | '25' | '50' | '75' | '100' | null | undefined;
};
type ApiPhilosophySharedTypeShape18 = ApiPhilosophySharedTypeObject0<ApiPhilosophySharedTypeShape77>;
type ApiPhilosophySharedTypeShape19 = {
    /**
     * Rounded
     */
    rounded?: '0' | '1' | '2' | '3' | '4' | '5' | 'circle' | 'pill' | null | undefined;
    /**
     * Shadow
     */
    shadow?: 'none' | 'sm' | 'normal' | 'lg' | null | undefined;
    /**
     * Spacing
     */
    spacing?: 'compact' | 'normal' | 'relaxed' | null | undefined;
};
type ApiPhilosophySharedTypeShape20 = {
    /**
     * Variant
     */
    variant?: 'primary' | 'secondary' | 'success' | 'info' | 'warning' | 'danger' | 'light' | 'dark' | undefined;
    /**
     * Verticalalign
     */
    verticalAlign?: 'baseline' | 'top' | 'middle' | 'bottom' | null | undefined;
    /**
     * Widthvalue
     */
    widthValue?: 'auto' | '25' | '50' | '75' | '100' | null | undefined;
};
type ApiPhilosophySharedTypeShape21 = {
    /**
     * Rounded
     */
    rounded?: '0' | '1' | '2' | '3' | '4' | '5' | 'circle' | 'pill' | null | undefined;
    /**
     * Shadow
     */
    shadow?: 'none' | 'sm' | 'normal' | 'lg' | null | undefined;
    /**
     * Size
     */
    size?: 'sm' | 'lg' | null | undefined;
    /**
     * Spacing
     */
    spacing?: 'compact' | 'normal' | 'relaxed' | null | undefined;
};
type ApiPhilosophySharedTypeShape22 = {
    /**
     * Title
     */
    title?: string | undefined;
    /**
     * Verticalalign
     */
    verticalAlign?: 'baseline' | 'top' | 'middle' | 'bottom' | null | undefined;
    /**
     * Widthvalue
     */
    widthValue?: 'auto' | '25' | '50' | '75' | '100' | null | undefined;
};
type ApiPhilosophySharedTypeShape23 = {
    /**
     * Estimated Minutes
     */
    estimated_minutes: number | null;
    /**
     * Key
     */
    key: string;
    /**
     * Lesson Id
     */
    lesson_id: string;
    published_at: string;
    /**
     * Release Id
     */
    release_id: string;
    /**
     * Short Takeaway
     */
    short_takeaway: string;
    /**
     * Summary
     */
    summary: string;
    /**
     * Title
     */
    title: string;
};
type ApiPhilosophySharedTypeShape24 = {
    /**
     * Page
     */
    page: number;
    /**
     * Pagesize
     */
    pageSize: number;
    /**
     * Total
     */
    total: number;
};
type ApiPhilosophySharedTypeShape25 = {
    /**
     * Colormode
     */
    colorMode?: 'light' | 'dark' | null | undefined;
    /**
     * Cssclasses
     */
    cssClasses?: string | null | undefined;
    /**
     * Disabled
     */
    disabled?: boolean | undefined;
};
type ApiPhilosophySharedTypeShape26 = ApiPhilosophySharedTypeObject0<ApiPhilosophySharedTypeShape78 & {
    reply_to: StaffSimulatorReference | null;
    simulator_json: DeviceJson;
    /**
     * Template Id
     */
    template_id: string;
    thread_id: string | null;
    /**
     * Topics
     */
    topics: Array<LessonTopicSnapshotWire>;
    variant_group: string | null;
    variant_weight: number;
}>;
type ApiPhilosophySharedTypeShape27 = ApiPhilosophySharedTypeObject0<ApiPhilosophySharedTypeShape78>;
type ApiPhilosophySharedTypeShape29 = {
    /**
     * Categories
     */
    categories?: Array<string> | undefined;
    /**
     * Category
     */
    category?: string | undefined;
    /**
     * Description
     */
    description?: string | undefined;
};
type ApiPhilosophySharedTypeShape30 = {
    published_at: string;
    /**
     * Release Id
     */
    release_id: string;
    /**
     * Scenario Id
     */
    scenario_id: string;
    /**
     * Slug
     */
    slug: string;
    /**
     * Title
     */
    title: string;
};
type ApiPhilosophySharedTypeShape31 = {
    /**
     * Content Json Text
     */
    content_json_text?: string | null | undefined;
    /**
     * Content Markdown
     */
    content_markdown: string;
    /**
     * Description
     */
    description: string;
    /**
     * Key
     */
    key: string;
    /**
     * Kind
     */
    kind: 'lesson';
    /**
     * Minutes
     */
    minutes: string;
    /**
     * Short Takeaway
     */
    short_takeaway: string;
    /**
     * Source Release Id
     */
    source_release_id: string | null;
    /**
     * Summary
     */
    summary: string;
    /**
     * Title
     */
    title: string;
    /**
     * Topics
     */
    topics: Array<StaffTopicDraft>;
    /**
     * Version
     */
    version: string;
};
type ApiPhilosophySharedTypeShape32 = {
    /**
     * Colormode
     */
    colorMode?: 'light' | 'dark' | null | undefined;
    /**
     * Cssclasses
     */
    cssClasses?: string | null | undefined;
    /**
     * Defaultactivekey
     */
    defaultActiveKey?: string | undefined;
};
type ApiPhilosophySharedTypeShape33 = {
    /**
     * Colormode
     */
    colorMode?: 'light' | 'dark' | null | undefined;
    /**
     * Cssclasses
     */
    cssClasses?: string | null | undefined;
    /**
     * Defaultopen
     */
    defaultOpen?: boolean | undefined;
};
type ApiPhilosophySharedTypeShape34 = {
    links: CollectionLinks;
    /**
     * Page
     */
    page: number;
    /**
     * Pagesize
     */
    pageSize: number;
};
type ApiPhilosophySharedTypeShape35 = {
    /**
     * Format
     */
    format: 'plain' | 'html';
    /**
     * Heightvalue
     */
    heightValue?: 'auto' | '25' | '50' | '75' | '100' | null | undefined;
    /**
     * Id
     */
    id: string;
};
type ApiPhilosophySharedTypeShape36 = {
    /**
     * Content Markdown
     */
    content_markdown: string;
    content_updated_at: string | null;
    /**
     * Description
     */
    description: string;
};
type ApiPhilosophySharedTypeShape37 = {
    /**
     * Attachment Behavior
     */
    attachment_behavior: string;
    /**
     * Attachment Name
     */
    attachment_name: string;
    /**
     * Attachment Type
     */
    attachment_type: string;
    browser: StaffSimulatorBrowserOutput | null;
    /**
     * Channel
     */
    channel: 'email' | 'sms' | 'phone' | 'browser';
    content_json: JsonObjectOutput;
    /**
     * Description
     */
    description: string;
    /**
     * Device Contract
     */
    device_contract: string;
};
type ApiPhilosophySharedTypeShape38 = {
    /**
     * Release Id
     */
    release_id: string;
    /**
     * Template Id
     */
    template_id: string;
    /**
     * Version
     */
    version: number;
};
type ApiPhilosophySharedTypeShape39 = {
    baseline_scenario?: StaffCourseStep | null | undefined;
    /**
     * Categories
     */
    categories?: Array<string> | undefined;
    /**
     * Category
     */
    category?: string | undefined;
    /**
     * Course Id
     */
    course_id: string;
};
type ApiPhilosophySharedTypeShape40 = {
    created_at: string;
    /**
     * Digest
     */
    digest: string;
    /**
     * Operation Id
     */
    operation_id: string;
    /**
     * Release Id
     */
    release_id: string;
};
type ApiPhilosophySharedTypeShape41 = {
    /**
     * Variant
     */
    variant?: 'primary' | 'secondary' | 'success' | 'info' | 'warning' | 'danger' | 'light' | 'dark' | 'link' | undefined;
    /**
     * Verticalalign
     */
    verticalAlign?: 'baseline' | 'top' | 'middle' | 'bottom' | null | undefined;
    /**
     * Widthvalue
     */
    widthValue?: 'auto' | '25' | '50' | '75' | '100' | null | undefined;
};
type ApiPhilosophySharedTypeShape42 = {
    /**
     * Captionslabel
     */
    captionsLabel?: string | undefined;
    /**
     * Captionslanguage
     */
    captionsLanguage?: string | undefined;
    /**
     * Captionssrc
     */
    captionsSrc?: string | undefined;
    /**
     * Colormode
     */
    colorMode?: 'light' | 'dark' | null | undefined;
    /**
     * Controls
     */
    controls?: boolean | undefined;
    /**
     * Cssclasses
     */
    cssClasses?: string | null | undefined;
};
type ApiPhilosophySharedTypeShape43 = {
    /**
     * Variant
     */
    variant?: 'primary' | 'secondary' | 'success' | 'info' | 'warning' | 'danger' | 'light' | 'dark' | null | undefined;
    /**
     * Verticalalign
     */
    verticalAlign?: 'baseline' | 'top' | 'middle' | 'bottom' | null | undefined;
    /**
     * Widthvalue
     */
    widthValue?: 'auto' | '25' | '50' | '75' | '100' | null | undefined;
};
type ApiPhilosophySharedTypeShape44 = {
    /**
     * Action
     */
    action: 'publish' | 'withdraw';
    actor_id: string;
    created_at: string;
    /**
     * Digest
     */
    digest: string;
};
type ApiPhilosophySharedTypeShape45 = {
    /**
     * Alignself
     */
    alignSelf?: 'auto' | 'start' | 'end' | 'center' | 'baseline' | 'stretch' | null | undefined;
    /**
     * Alignment
     */
    alignment?: 'start' | 'center' | 'end' | null | undefined;
    /**
     * Animation
     */
    animation?: 'glow' | 'wave' | null | undefined;
    /**
     * Arialabel
     */
    ariaLabel?: string | null | undefined;
};
type ApiPhilosophySharedTypeShape46 = {
    /**
     * Categories
     */
    categories?: Array<string> | undefined;
    /**
     * Category
     */
    category?: string | undefined;
    content_json?: LessonSlideDocumentOutput | null | undefined;
};
type ApiPhilosophySharedTypeShape47 = {
    /**
     * Categories
     */
    categories?: Array<string> | undefined;
    /**
     * Category
     */
    category?: string | undefined;
    content_json?: LessonSlideDocumentInput | null | undefined;
};
type ApiPhilosophySharedTypeShape48 = {
    /**
     * Max
     */
    max?: number | undefined;
    /**
     * Maxheight
     */
    maxHeight?: string | null | undefined;
    /**
     * Maxwidth
     */
    maxWidth?: string | null | undefined;
    /**
     * Min
     */
    min?: number | undefined;
    /**
     * Minheight
     */
    minHeight?: string | null | undefined;
    /**
     * Minwidth
     */
    minWidth?: string | null | undefined;
};
type ApiPhilosophySharedTypeShape50 = {
    /**
     * Newwindow
     */
    newWindow?: boolean | undefined;
    /**
     * Objectposition
     */
    objectPosition?: 'center' | 'top' | 'bottom' | 'left' | 'right' | null | undefined;
    /**
     * Opacity
     */
    opacity?: number | null | undefined;
    /**
     * Outline
     */
    outline?: boolean | undefined;
};
type ApiPhilosophySharedTypeShape51 = {
    /**
     * Triggertext
     */
    triggerText?: string | null | undefined;
    /**
     * Verticalalign
     */
    verticalAlign?: 'baseline' | 'top' | 'middle' | 'bottom' | null | undefined;
    /**
     * Widthvalue
     */
    widthValue?: 'auto' | '25' | '50' | '75' | '100' | null | undefined;
};
type ApiPhilosophySharedTypeShape52 = {
    /**
     * Thumbnail
     */
    thumbnail?: boolean | null | undefined;
    /**
     * Verticalalign
     */
    verticalAlign?: 'baseline' | 'top' | 'middle' | 'bottom' | null | undefined;
    /**
     * Widthvalue
     */
    widthValue?: 'auto' | '25' | '50' | '75' | '100' | null | undefined;
};
type ApiPhilosophySharedTypeShape53 = {
    /**
     * Vertical
     */
    vertical?: boolean | undefined;
    /**
     * Verticalalign
     */
    verticalAlign?: 'baseline' | 'top' | 'middle' | 'bottom' | null | undefined;
    /**
     * Widthvalue
     */
    widthValue?: 'auto' | '25' | '50' | '75' | '100' | null | undefined;
};
type ApiPhilosophySharedTypeShape54 = {
    /**
     * Colormode
     */
    colorMode?: 'light' | 'dark' | null | undefined;
    /**
     * Cssclasses
     */
    cssClasses?: string | null | undefined;
    /**
     * Direction
     */
    direction?: 'horizontal' | 'vertical' | undefined;
};
type ApiPhilosophySharedTypeShape56 = {
    /**
     * Alt
     */
    alt: string;
    /**
     * Arialabel
     */
    ariaLabel?: string | null | undefined;
    /**
     * Aspectratio
     */
    aspectRatio?: '1x1' | '4x3' | '16x9' | '21x9' | null | undefined;
};
type ApiPhilosophySharedTypeShape57 = {
    /**
     * Difficulty
     */
    difficulty: string;
    key: string;
    simulator_json: DeviceJson;
    /**
     * Variant Id
     */
    variant_id: string;
    weight: number;
};
type ApiPhilosophySharedTypeShape58 = {
    /**
     * Dependencies Available
     */
    dependencies_available: boolean;
    /**
     * Description
     */
    description?: string | undefined;
    /**
     * Digest
     */
    digest: string;
};
type ApiPhilosophySharedTypeShape59 = {
    /**
     * Group Members
     */
    group_members: Array<StaffSimulatorReference>;
    key: string;
    /**
     * Messages
     */
    messages: Array<JsonObjectOutput>;
};
type ApiPhilosophySharedTypeShape60 = {
    /**
     * Colspan
     */
    colSpan?: number | undefined;
    /**
     * Colormode
     */
    colorMode?: 'light' | 'dark' | null | undefined;
    /**
     * Cssclasses
     */
    cssClasses?: string | null | undefined;
};
type ApiPhilosophySharedTypeShape61 = {
    /**
     * Key
     */
    key: string;
    /**
     * Name
     */
    name: string;
    /**
     * Position
     */
    position: number;
    /**
     * Text Color
     */
    text_color?: string | null | undefined;
};
type ApiPhilosophySharedTypeShape62 = {
    /**
     * Cssclasses
     */
    cssClasses?: string | null | undefined;
    /**
     * Defaultvalue
     */
    defaultValue?: string | undefined;
    /**
     * Disabled
     */
    disabled?: boolean | undefined;
};
type ApiPhilosophySharedTypeShape63 = {
    /**
     * Flexgrow
     */
    flexGrow?: boolean | null | undefined;
    /**
     * Flexshrink
     */
    flexShrink?: boolean | null | undefined;
    /**
     * Flush
     */
    flush?: boolean | undefined;
};
type ApiPhilosophySharedTypeShape64 = {
    /**
     * Id
     */
    id: string;
    /**
     * Lineheight
     */
    lineHeight?: '1' | 'sm' | 'base' | 'lg' | null | undefined;
    /**
     * Loop
     */
    loop?: boolean | undefined;
};
type ApiPhilosophySharedTypeShape65 = {
    /**
     * Md
     */
    md?: number | null | undefined;
    /**
     * Minheight
     */
    minHeight?: string | null | undefined;
    /**
     * Minwidth
     */
    minWidth?: string | null | undefined;
};
type ApiPhilosophySharedTypeShape66 = {
    /**
     * Difficulty
     */
    difficulty: number;
    /**
     * Digest
     */
    digest: string;
    lessons_relation_status?: RelationStatus | null | undefined;
};
type ApiPhilosophySharedTypeShape67 = {
    /**
     * Targetid
     */
    targetId?: string | null | undefined;
    /**
     * Targetkey
     */
    targetKey?: string | null | undefined;
    /**
     * Text
     */
    text?: string | undefined;
};
type ApiPhilosophySharedTypeShape68 = {
    /**
     * Description
     */
    description: string;
    /**
     * Key
     */
    key: string;
    /**
     * Name
     */
    name: string;
};
type ApiPhilosophySharedTypeShape69 = {
    /**
     * Xl
     */
    xl?: number | null | undefined;
    /**
     * Xs
     */
    xs?: number | undefined;
    /**
     * Xxl
     */
    xxl?: number | null | undefined;
};
type ApiPhilosophySharedTypeShape70 = {
    /**
     * Description
     */
    description: string;
    id: string;
    /**
     * Key
     */
    key: string;
};
export type AccordionItemProps = ApiPhilosophySharedTypeObject0<ApiPhilosophySharedTypeShape10 & {
    /**
     * Colormode
     */
    colorMode?: 'light' | 'dark' | null | undefined;
    /**
     * Cssclasses
     */
    cssClasses?: string | null | undefined;
} & ApiPhilosophySharedTypeShape2 & {
    /**
     * Eventkey
     */
    eventKey: string;
} & ApiPhilosophySharedTypeShape14 & {
    /**
     * Id
     */
    id: string;
} & ApiPhilosophySharedTypeShape0 & ApiPhilosophySharedTypeShape19 & ApiPhilosophySharedTypeShape13 & ApiPhilosophySharedTypeShape22>;
export type AccordionProps = ApiPhilosophySharedTypeObject0<{
    /**
     * Alignself
     */
    alignSelf?: 'auto' | 'start' | 'end' | 'center' | 'baseline' | 'stretch' | null | undefined;
    /**
     * Alignment
     */
    alignment?: 'start' | 'center' | 'end' | null | undefined;
    /**
     * Alwaysopen
     */
    alwaysOpen?: boolean | undefined;
    /**
     * Arialabel
     */
    ariaLabel?: string | null | undefined;
} & ApiPhilosophySharedTypeShape12 & ApiPhilosophySharedTypeShape32 & ApiPhilosophySharedTypeShape2 & ApiPhilosophySharedTypeShape63 & ApiPhilosophySharedTypeShape17 & {
    /**
     * Id
     */
    id: string;
} & ApiPhilosophySharedTypeShape0 & ApiPhilosophySharedTypeShape19 & ApiPhilosophySharedTypeShape13 & {
    /**
     * Verticalalign
     */
    verticalAlign?: 'baseline' | 'top' | 'middle' | 'bottom' | null | undefined;
    /**
     * Widthvalue
     */
    widthValue?: 'auto' | '25' | '50' | '75' | '100' | null | undefined;
}>;
export type AlertProps = ApiPhilosophySharedTypeObject0<ApiPhilosophySharedTypeShape10 & {
    /**
     * Colormode
     */
    colorMode?: 'light' | 'dark' | null | undefined;
    /**
     * Cssclasses
     */
    cssClasses?: string | null | undefined;
    /**
     * Dismissible
     */
    dismissible?: boolean | undefined;
} & ApiPhilosophySharedTypeShape2 & ApiPhilosophySharedTypeShape14 & {
    /**
     * Id
     */
    id: string;
} & ApiPhilosophySharedTypeShape0 & ApiPhilosophySharedTypeShape19 & ApiPhilosophySharedTypeShape13 & ApiPhilosophySharedTypeShape20>;
export type AudioProps = ApiPhilosophySharedTypeObject0<ApiPhilosophySharedTypeShape18 & {
    /**
     * Autoplay
     */
    autoPlay?: boolean | undefined;
} & ApiPhilosophySharedTypeShape12 & ApiPhilosophySharedTypeShape42 & ApiPhilosophySharedTypeShape2 & ApiPhilosophySharedTypeShape14 & ApiPhilosophySharedTypeShape64 & ApiPhilosophySharedTypeShape6 & {
    /**
     * Muted
     */
    muted?: boolean | undefined;
} & ApiPhilosophySharedTypeShape1 & ApiPhilosophySharedTypeShape19 & {
    /**
     * Src
     */
    src?: string | undefined;
} & ApiPhilosophySharedTypeShape13 & {
    /**
     * Verticalalign
     */
    verticalAlign?: 'baseline' | 'top' | 'middle' | 'bottom' | null | undefined;
    /**
     * Widthvalue
     */
    widthValue?: 'auto' | '25' | '50' | '75' | '100' | null | undefined;
}>;
export type BadgeProps = ApiPhilosophySharedTypeObject0<ApiPhilosophySharedTypeShape10 & {
    /**
     * Colormode
     */
    colorMode?: 'light' | 'dark' | null | undefined;
    /**
     * Cssclasses
     */
    cssClasses?: string | null | undefined;
} & ApiPhilosophySharedTypeShape2 & {
    /**
     * Element
     */
    element?: 'div' | 'span' | undefined;
} & ApiPhilosophySharedTypeShape14 & {
    /**
     * Id
     */
    id: string;
} & ApiPhilosophySharedTypeShape0 & {
    /**
     * Pill
     */
    pill?: boolean | undefined;
} & ApiPhilosophySharedTypeShape19 & {
    /**
     * Text
     */
    text: string;
} & ApiPhilosophySharedTypeShape13 & ApiPhilosophySharedTypeShape20>;
export type BootstrapBlock = SlideCloseButton | SlidePlaceholder | SlidePlaceholderButton | SlideSpinner | SlideFormLabel | SlideTabContainer | SlideTabContent | SlideTabPane | SlideNavbar | SlideNavbarBrand | SlideNavbarToggle | SlideNavbarCollapse | SlideNav | SlideNavLink | SlidePagination | SlidePaginationItem | SlideInputGroup | SlideInputGroupText | SlideProgressGroup | SlideDropdownDivider | SlideDropdownHeader | SlideStack | SlideDivider | SlideAlert | SlideContentList | SlideContentListItem | SlideDescriptionList | SlideDescriptionTerm | SlideDescriptionDetails | SlideContainer | SlideText | SlideFigure | SlideBlockquote | SlideFigcaption | SlideCite | SlideTable | SlideTableHead | SlideTableBody | SlideTableFoot | SlideTableRow | SlideTableHeader | SlideTableCell | SlideTableCaption | SlideIndicator | SlideBadge | SlideListGroup | SlideListGroupItem | SlideCard | SlideCardHeader | SlideCardBody | SlideCardFooter | SlideCardTitle | SlideCardSubtitle | SlideCardText | SlideCardLink | SlideCardImage | SlideCardImageOverlay | SlideCardGroup;
export type BootstrapProps = ApiPhilosophySharedTypeObject0<ApiPhilosophySharedTypeShape10 & {
    /**
     * Colormode
     */
    colorMode?: 'light' | 'dark' | null | undefined;
    /**
     * Cssclasses
     */
    cssClasses?: string | null | undefined;
} & ApiPhilosophySharedTypeShape2 & ApiPhilosophySharedTypeShape14 & {
    /**
     * Id
     */
    id: string;
} & ApiPhilosophySharedTypeShape0 & ApiPhilosophySharedTypeShape19 & ApiPhilosophySharedTypeShape13 & {
    /**
     * Verticalalign
     */
    verticalAlign?: 'baseline' | 'top' | 'middle' | 'bottom' | null | undefined;
    /**
     * Widthvalue
     */
    widthValue?: 'auto' | '25' | '50' | '75' | '100' | null | undefined;
}>;
export type BreadcrumbItemProps = ApiPhilosophySharedTypeObject0<{
    /**
     * Active
     */
    active?: boolean | undefined;
} & ApiPhilosophySharedTypeShape10 & {
    /**
     * Colormode
     */
    colorMode?: 'light' | 'dark' | null | undefined;
    /**
     * Cssclasses
     */
    cssClasses?: string | null | undefined;
} & ApiPhilosophySharedTypeShape2 & ApiPhilosophySharedTypeShape14 & {
    /**
     * Href
     */
    href?: string | null | undefined;
    /**
     * Id
     */
    id: string;
} & ApiPhilosophySharedTypeShape0 & ApiPhilosophySharedTypeShape19 & {
    /**
     * Text
     */
    text?: string | undefined;
} & ApiPhilosophySharedTypeShape13 & {
    /**
     * Verticalalign
     */
    verticalAlign?: 'baseline' | 'top' | 'middle' | 'bottom' | null | undefined;
    /**
     * Widthvalue
     */
    widthValue?: 'auto' | '25' | '50' | '75' | '100' | null | undefined;
}>;
export type BreadcrumbProps = ApiPhilosophySharedTypeObject0<ApiPhilosophySharedTypeShape10 & {
    /**
     * Colormode
     */
    colorMode?: 'light' | 'dark' | null | undefined;
    /**
     * Cssclasses
     */
    cssClasses?: string | null | undefined;
} & ApiPhilosophySharedTypeShape2 & ApiPhilosophySharedTypeShape14 & {
    /**
     * Id
     */
    id: string;
} & ApiPhilosophySharedTypeShape0 & ApiPhilosophySharedTypeShape19 & ApiPhilosophySharedTypeShape13 & {
    /**
     * Verticalalign
     */
    verticalAlign?: 'baseline' | 'top' | 'middle' | 'bottom' | null | undefined;
    /**
     * Widthvalue
     */
    widthValue?: 'auto' | '25' | '50' | '75' | '100' | null | undefined;
}>;
export type ButtonGroupProps = ApiPhilosophySharedTypeObject0<ApiPhilosophySharedTypeShape10 & {
    /**
     * Colormode
     */
    colorMode?: 'light' | 'dark' | null | undefined;
    /**
     * Cssclasses
     */
    cssClasses?: string | null | undefined;
} & ApiPhilosophySharedTypeShape2 & ApiPhilosophySharedTypeShape14 & {
    /**
     * Id
     */
    id: string;
} & ApiPhilosophySharedTypeShape0 & ApiPhilosophySharedTypeShape21 & ApiPhilosophySharedTypeShape13 & ApiPhilosophySharedTypeShape53>;
export type ButtonProps = ApiPhilosophySharedTypeObject0<{
    /**
     * Action
     */
    action?: 'none' | 'link' | 'toggle' | 'show' | 'hide' | 'select-tab' | 'next-slide' | 'previous-slide' | undefined;
    /**
     * Active
     */
    active?: boolean | null | undefined;
} & ApiPhilosophySharedTypeShape10 & ApiPhilosophySharedTypeShape25 & ApiPhilosophySharedTypeShape2 & ApiPhilosophySharedTypeShape14 & {
    /**
     * Href
     */
    href?: string | null | undefined;
    /**
     * Id
     */
    id: string;
} & ApiPhilosophySharedTypeShape5 & ApiPhilosophySharedTypeShape50 & ApiPhilosophySharedTypeShape3 & ApiPhilosophySharedTypeShape21 & ApiPhilosophySharedTypeShape67 & ApiPhilosophySharedTypeShape13 & ApiPhilosophySharedTypeShape41>;
export type CardImageProps = ApiPhilosophySharedTypeObject0<{
    /**
     * Alignself
     */
    alignSelf?: 'auto' | 'start' | 'end' | 'center' | 'baseline' | 'stretch' | null | undefined;
    /**
     * Alignment
     */
    alignment?: 'start' | 'center' | 'end' | null | undefined;
} & ApiPhilosophySharedTypeShape56 & ApiPhilosophySharedTypeShape12 & {
    /**
     * Colormode
     */
    colorMode?: 'light' | 'dark' | null | undefined;
    /**
     * Cssclasses
     */
    cssClasses?: string | null | undefined;
} & ApiPhilosophySharedTypeShape2 & ApiPhilosophySharedTypeShape14 & {
    /**
     * Id
     */
    id: string;
} & ApiPhilosophySharedTypeShape5 & {
    /**
     * Objectfit
     */
    objectFit?: 'contain' | 'cover' | 'fill' | 'scale-down' | 'none' | null | undefined;
} & ApiPhilosophySharedTypeShape1 & {
    /**
     * Position
     */
    position?: 'top' | 'bottom' | undefined;
} & ApiPhilosophySharedTypeShape19 & {
    /**
     * Src
     */
    src: string;
} & ApiPhilosophySharedTypeShape13 & ApiPhilosophySharedTypeShape52>;
export type CardLinkProps = ApiPhilosophySharedTypeObject0<ApiPhilosophySharedTypeShape10 & {
    /**
     * Colormode
     */
    colorMode?: 'light' | 'dark' | null | undefined;
    /**
     * Cssclasses
     */
    cssClasses?: string | null | undefined;
} & ApiPhilosophySharedTypeShape2 & ApiPhilosophySharedTypeShape14 & {
    /**
     * Href
     */
    href: string;
    /**
     * Id
     */
    id: string;
} & ApiPhilosophySharedTypeShape0 & ApiPhilosophySharedTypeShape19 & {
    /**
     * Text
     */
    text: string;
} & ApiPhilosophySharedTypeShape13 & {
    /**
     * Verticalalign
     */
    verticalAlign?: 'baseline' | 'top' | 'middle' | 'bottom' | null | undefined;
    /**
     * Widthvalue
     */
    widthValue?: 'auto' | '25' | '50' | '75' | '100' | null | undefined;
}>;
export type CardSubtitleProps = ApiPhilosophySharedTypeObject0<ApiPhilosophySharedTypeShape10 & {
    /**
     * Colormode
     */
    colorMode?: 'light' | 'dark' | null | undefined;
    /**
     * Cssclasses
     */
    cssClasses?: string | null | undefined;
} & ApiPhilosophySharedTypeShape2 & {
    /**
     * Element
     */
    element?: 'h1' | 'h2' | 'h3' | 'h4' | 'h5' | 'h6' | undefined;
} & ApiPhilosophySharedTypeShape16 & ApiPhilosophySharedTypeShape35 & ApiPhilosophySharedTypeShape0 & ApiPhilosophySharedTypeShape19 & {
    /**
     * Text
     */
    text: string;
} & ApiPhilosophySharedTypeShape13 & {
    /**
     * Verticalalign
     */
    verticalAlign?: 'baseline' | 'top' | 'middle' | 'bottom' | null | undefined;
    /**
     * Widthvalue
     */
    widthValue?: 'auto' | '25' | '50' | '75' | '100' | null | undefined;
}>;
export type CardTitleProps = ApiPhilosophySharedTypeObject0<ApiPhilosophySharedTypeShape10 & {
    /**
     * Colormode
     */
    colorMode?: 'light' | 'dark' | null | undefined;
    /**
     * Cssclasses
     */
    cssClasses?: string | null | undefined;
} & ApiPhilosophySharedTypeShape2 & {
    /**
     * Element
     */
    element?: 'h1' | 'h2' | 'h3' | 'h4' | 'h5' | 'h6' | undefined;
} & ApiPhilosophySharedTypeShape16 & ApiPhilosophySharedTypeShape35 & ApiPhilosophySharedTypeShape0 & ApiPhilosophySharedTypeShape19 & {
    /**
     * Text
     */
    text: string;
} & ApiPhilosophySharedTypeShape13 & {
    /**
     * Verticalalign
     */
    verticalAlign?: 'baseline' | 'top' | 'middle' | 'bottom' | null | undefined;
    /**
     * Widthvalue
     */
    widthValue?: 'auto' | '25' | '50' | '75' | '100' | null | undefined;
}>;
export type CarouselItemProps = ApiPhilosophySharedTypeObject0<ApiPhilosophySharedTypeShape10 & {
    /**
     * Caption
     */
    caption?: string | undefined;
    /**
     * Colormode
     */
    colorMode?: 'light' | 'dark' | null | undefined;
    /**
     * Cssclasses
     */
    cssClasses?: string | null | undefined;
} & ApiPhilosophySharedTypeShape2 & {
    /**
     * Eventkey
     */
    eventKey: string;
} & ApiPhilosophySharedTypeShape14 & {
    /**
     * Id
     */
    id: string;
} & ApiPhilosophySharedTypeShape0 & ApiPhilosophySharedTypeShape19 & ApiPhilosophySharedTypeShape13 & ApiPhilosophySharedTypeShape22>;
export type CarouselProps = ApiPhilosophySharedTypeObject0<ApiPhilosophySharedTypeShape10 & {
    /**
     * Colormode
     */
    colorMode?: 'light' | 'dark' | null | undefined;
    /**
     * Controls
     */
    controls?: boolean | undefined;
    /**
     * Cssclasses
     */
    cssClasses?: string | null | undefined;
    /**
     * Defaultactivekey
     */
    defaultActiveKey?: string | undefined;
} & ApiPhilosophySharedTypeShape2 & {
    /**
     * Fade
     */
    fade?: boolean | undefined;
} & ApiPhilosophySharedTypeShape14 & {
    /**
     * Id
     */
    id: string;
    /**
     * Indicators
     */
    indicators?: boolean | undefined;
    /**
     * Interval
     */
    interval?: number | undefined;
} & ApiPhilosophySharedTypeShape0 & ApiPhilosophySharedTypeShape19 & ApiPhilosophySharedTypeShape13 & {
    /**
     * Verticalalign
     */
    verticalAlign?: 'baseline' | 'top' | 'middle' | 'bottom' | null | undefined;
    /**
     * Widthvalue
     */
    widthValue?: 'auto' | '25' | '50' | '75' | '100' | null | undefined;
}>;
export type CategoryPage = ApiPhilosophySharedTypeObject0<{
    /**
     * Items
     */
    items: Array<CategoryRecord>;
    links: CollectionLinks;
} & ApiPhilosophySharedTypeShape24>;
export type CategoryRecord = ApiPhilosophySharedTypeObject0<ApiPhilosophySharedTypeShape70 & {
    /**
     * Name
     */
    name: string;
}>;
export type CategoryValues = ApiPhilosophySharedTypeObject0<ApiPhilosophySharedTypeShape68>;
export type CloseButtonProps = ApiPhilosophySharedTypeObject0<ApiPhilosophySharedTypeShape10 & ApiPhilosophySharedTypeShape25 & ApiPhilosophySharedTypeShape2 & ApiPhilosophySharedTypeShape14 & {
    /**
     * Id
     */
    id: string;
    /**
     * Label
     */
    label?: string | undefined;
} & ApiPhilosophySharedTypeShape0 & ApiPhilosophySharedTypeShape19 & ApiPhilosophySharedTypeShape13 & {
    /**
     * Verticalalign
     */
    verticalAlign?: 'baseline' | 'top' | 'middle' | 'bottom' | null | undefined;
    /**
     * Widthvalue
     */
    widthValue?: 'auto' | '25' | '50' | '75' | '100' | null | undefined;
}>;
export type CollectionLinks = {
    /**
     * First
     */
    first: string;
    /**
     * Last
     */
    last: string | null;
    /**
     * Next
     */
    next: string | null;
    /**
     * Previous
     */
    previous: string | null;
    /**
     * Self
     */
    self: string;
};
export type ContainerProps = ApiPhilosophySharedTypeObject0<ApiPhilosophySharedTypeShape10 & {
    /**
     * Colormode
     */
    colorMode?: 'light' | 'dark' | null | undefined;
    /**
     * Cssclasses
     */
    cssClasses?: string | null | undefined;
} & ApiPhilosophySharedTypeShape2 & {
    /**
     * Flexgrow
     */
    flexGrow?: boolean | null | undefined;
    /**
     * Flexshrink
     */
    flexShrink?: boolean | null | undefined;
    /**
     * Fluid
     */
    fluid?: boolean | 'sm' | 'md' | 'lg' | 'xl' | 'xxl' | undefined;
} & ApiPhilosophySharedTypeShape17 & {
    /**
     * Id
     */
    id: string;
} & ApiPhilosophySharedTypeShape4 & ApiPhilosophySharedTypeShape15 & {
    /**
     * Padding
     */
    padding?: number | undefined;
} & ApiPhilosophySharedTypeShape11 & {
    /**
     * Parentid
     */
    parentId?: string | null | undefined;
} & ApiPhilosophySharedTypeShape19 & ApiPhilosophySharedTypeShape13 & {
    /**
     * Verticalalign
     */
    verticalAlign?: 'baseline' | 'top' | 'middle' | 'bottom' | null | undefined;
    /**
     * Widthvalue
     */
    widthValue?: 'auto' | '25' | '50' | '75' | '100' | null | undefined;
}>;
export type ContentListProps = ApiPhilosophySharedTypeObject0<ApiPhilosophySharedTypeShape10 & {
    /**
     * Colormode
     */
    colorMode?: 'light' | 'dark' | null | undefined;
    /**
     * Cssclasses
     */
    cssClasses?: string | null | undefined;
} & ApiPhilosophySharedTypeShape2 & ApiPhilosophySharedTypeShape14 & {
    /**
     * Id
     */
    id: string;
    /**
     * Inline
     */
    inline?: boolean | undefined;
} & ApiPhilosophySharedTypeShape4 & {
    /**
     * Ordered
     */
    ordered?: boolean | undefined;
} & ApiPhilosophySharedTypeShape3 & ApiPhilosophySharedTypeShape19 & ApiPhilosophySharedTypeShape13 & {
    /**
     * Unstyled
     */
    unstyled?: boolean | undefined;
    /**
     * Verticalalign
     */
    verticalAlign?: 'baseline' | 'top' | 'middle' | 'bottom' | null | undefined;
    /**
     * Widthvalue
     */
    widthValue?: 'auto' | '25' | '50' | '75' | '100' | null | undefined;
}>;
export type DeviceJson = {
    contacts?: Array<{
        display_name: string;
        email?: string | undefined;
        email_addresses?: Array<{
            label: string;
            number?: string | undefined;
            value: string;
            [key: string]: unknown;
        }> | undefined;
        id: string;
        number?: string | undefined;
        phone_numbers?: Array<{
            label: string;
            number?: string | undefined;
            value: string;
            [key: string]: unknown;
        }> | undefined;
        [key: string]: unknown;
    }> | undefined;
    device?: {
        main_menu_items?: Array<{
            app?: 'email' | 'messages' | 'internet' | 'phone' | 'home' | undefined;
            id: string;
            label: string;
            [key: string]: unknown;
        }> | undefined;
        secondary_defaults?: {
            email?: string | undefined;
            home?: string | undefined;
            internet?: string | undefined;
            messages?: string | undefined;
            phone?: string | undefined;
            [key: string]: unknown;
        } | undefined;
        [key: string]: unknown;
    } | undefined;
    directory?: Array<{
        contact_id?: null | string | undefined;
        description?: null | string | undefined;
        id: string;
        label: string;
        number?: null | string | undefined;
        url?: null | string | undefined;
        [key: string]: unknown;
    }> | undefined;
    email?: {
        detail?: null | {
            attachment_behavior?: string | undefined;
            attachment_name?: string | undefined;
            attachment_type?: string | undefined;
            bcc?: string | undefined;
            body: string;
            cc?: string | undefined;
            date_at?: string | undefined;
            from: string;
            from_addr?: string | undefined;
            from_display_name?: string | undefined;
            id: string;
            links?: Array<{
                href: string;
                text: string;
                title?: string | undefined;
                [key: string]: unknown;
            }> | undefined;
            reply_to?: string | undefined;
            return_path?: string | undefined;
            snippet?: string | undefined;
            subject: string;
            to?: string | undefined;
            unread?: boolean | undefined;
            [key: string]: unknown;
        } | undefined;
        messages?: Array<{
            attachment_behavior?: string | undefined;
            attachment_name?: string | undefined;
            attachment_type?: string | undefined;
            bcc?: string | undefined;
            body?: string | undefined;
            cc?: string | undefined;
            date_at?: string | undefined;
            folder_id: string;
            from: string;
            from_addr?: string | undefined;
            from_display_name?: string | undefined;
            id: string;
            links?: Array<{
                href: string;
                text: string;
                title?: string | undefined;
                [key: string]: unknown;
            }> | undefined;
            reply_to?: string | undefined;
            return_path?: string | undefined;
            snippet?: string | undefined;
            subject: string;
            to?: string | undefined;
            unread?: boolean | undefined;
            [key: string]: unknown;
        }> | undefined;
        [key: string]: unknown;
    } | undefined;
    entry_point: {
        app: 'email' | 'messages' | 'internet' | 'phone' | 'home';
        screen: string;
        target?: {
            id: string;
            kind: 'conversation';
            [key: string]: unknown;
        } | {
            id: string;
            kind: 'email';
            [key: string]: unknown;
        } | {
            id: string;
            kind: 'contact';
            [key: string]: unknown;
        } | {
            id: string;
            kind: 'call';
            [key: string]: unknown;
        } | {
            id: string;
            kind: 'photo';
            [key: string]: unknown;
        } | {
            id: string;
            kind: 'vault-entry';
            [key: string]: unknown;
        } | {
            folder: null | string;
            kind: 'vault-folder';
            [key: string]: unknown;
        } | undefined;
        [key: string]: unknown;
    };
    home?: {
        home?: {
            widgets?: Array<{
                id: string;
                label?: string | undefined;
                type?: string | undefined;
                [key: string]: unknown;
            }> | undefined;
            [key: string]: unknown;
        } | undefined;
        settings?: {
            sections?: Array<{
                id: string;
                title: string;
                [key: string]: unknown;
            }> | undefined;
            [key: string]: unknown;
        } | undefined;
        store?: {
            featured_apps?: Array<{
                id: string;
                name: string;
                [key: string]: unknown;
            }> | undefined;
            [key: string]: unknown;
        } | undefined;
        [key: string]: unknown;
    } | undefined;
    internet?: {
        forms?: Array<{
            fields: Array<{
                label: string;
                name: string;
                type: 'text' | 'password' | 'email';
                [key: string]: unknown;
            }>;
            id: string;
            page_id?: string | undefined;
            [key: string]: unknown;
        }> | undefined;
        pages?: Array<{
            buttons?: Array<{
                href?: string | undefined;
                label?: string | undefined;
                target_page_id?: string | undefined;
                [key: string]: unknown;
            }> | undefined;
            content?: string | undefined;
            id: string;
            layout?: string | undefined;
            logo_url?: null | string | undefined;
            show_media_placeholder?: boolean | undefined;
            submit_target_page_id?: null | string | undefined;
            title: string;
            url: string;
            warning_banner?: null | string | undefined;
            [key: string]: unknown;
        }> | undefined;
        [key: string]: unknown;
    } | undefined;
    messages?: {
        thread_detail?: null | {
            id?: string | undefined;
            last_at?: string | undefined;
            messages: Array<{
                attachment?: {
                    label: string;
                    url?: string | undefined;
                    [key: string]: unknown;
                } | undefined;
                delay_seconds?: number | undefined;
                from: 'them' | 'me';
                id?: string | undefined;
                sender_number?: string | undefined;
                text: string;
                timestamp?: string | undefined;
                [key: string]: unknown;
            }>;
            sender_display_name?: string | undefined;
            sender_number?: string | undefined;
            unread?: boolean | undefined;
            [key: string]: unknown;
        } | undefined;
        threads?: Array<{
            contact_name?: string | undefined;
            contact_number?: string | undefined;
            id: string;
            last_at?: string | undefined;
            snippet?: string | undefined;
            unread?: boolean | undefined;
            [key: string]: unknown;
        }> | undefined;
        [key: string]: unknown;
    } | undefined;
    phone?: {
        calls?: Array<{
            avatar_url?: string | undefined;
            caller_title?: string | undefined;
            duration_seconds?: number | undefined;
            id: string;
            name?: string | undefined;
            number?: string | undefined;
            timestamp?: string | undefined;
            transcript?: string | undefined;
            type: 'incoming' | 'calling' | 'received' | 'accepted' | 'missed' | 'voicemail' | 'unanswered' | 'cancelled' | 'declined' | 'outgoing';
            [key: string]: unknown;
        }> | undefined;
        contacts?: Array<string> | undefined;
        dial?: {
            digits?: string | undefined;
            [key: string]: unknown;
        } | undefined;
        history?: Array<{
            direction?: 'in' | 'out' | 'missed' | 'voicemail' | undefined;
            duration_seconds?: number | undefined;
            id: string;
            name?: string | undefined;
            number?: string | undefined;
            timestamp?: string | undefined;
            [key: string]: unknown;
        }> | undefined;
        incoming_call?: null | {
            avatar_url?: string | undefined;
            caller_name?: string | undefined;
            caller_title?: string | undefined;
            phone_number?: string | undefined;
            transcript?: string | undefined;
            [key: string]: unknown;
        } | undefined;
        voicemail?: {
            caller_name?: string | undefined;
            phone_number?: string | undefined;
            timestamp?: string | undefined;
            transcript?: string | undefined;
            [key: string]: unknown;
        } | undefined;
        [key: string]: unknown;
    } | undefined;
    schema_version?: 1 | undefined;
    [key: string]: unknown;
};
export type DividerProps = ApiPhilosophySharedTypeObject0<ApiPhilosophySharedTypeShape10 & ApiPhilosophySharedTypeShape54 & ApiPhilosophySharedTypeShape2 & ApiPhilosophySharedTypeShape14 & {
    /**
     * Id
     */
    id: string;
} & ApiPhilosophySharedTypeShape0 & ApiPhilosophySharedTypeShape19 & ApiPhilosophySharedTypeShape13 & {
    /**
     * Verticalalign
     */
    verticalAlign?: 'baseline' | 'top' | 'middle' | 'bottom' | null | undefined;
    /**
     * Widthvalue
     */
    widthValue?: 'auto' | '25' | '50' | '75' | '100' | null | undefined;
}>;
export type DropdownItemProps = ApiPhilosophySharedTypeObject0<{
    /**
     * Action
     */
    action?: 'none' | 'link' | 'toggle' | 'show' | 'hide' | 'select-tab' | 'next-slide' | 'previous-slide' | undefined;
    /**
     * Active
     */
    active?: boolean | null | undefined;
} & ApiPhilosophySharedTypeShape10 & ApiPhilosophySharedTypeShape25 & ApiPhilosophySharedTypeShape2 & {
    /**
     * Eventkey
     */
    eventKey?: string | null | undefined;
} & ApiPhilosophySharedTypeShape14 & {
    /**
     * Href
     */
    href?: string | null | undefined;
    /**
     * Id
     */
    id: string;
} & ApiPhilosophySharedTypeShape5 & ApiPhilosophySharedTypeShape50 & ApiPhilosophySharedTypeShape3 & ApiPhilosophySharedTypeShape21 & ApiPhilosophySharedTypeShape67 & ApiPhilosophySharedTypeShape13 & ApiPhilosophySharedTypeShape41>;
export type DropdownProps = ApiPhilosophySharedTypeObject0<ApiPhilosophySharedTypeShape10 & {
    /**
     * Colormode
     */
    colorMode?: 'light' | 'dark' | null | undefined;
    /**
     * Cssclasses
     */
    cssClasses?: string | null | undefined;
} & ApiPhilosophySharedTypeShape2 & ApiPhilosophySharedTypeShape14 & {
    /**
     * Id
     */
    id: string;
} & ApiPhilosophySharedTypeShape5 & {
    /**
     * Nav
     */
    nav?: boolean | null | undefined;
} & ApiPhilosophySharedTypeShape1 & ApiPhilosophySharedTypeShape21 & {
    /**
     * Split
     */
    split?: boolean | null | undefined;
    /**
     * Text
     */
    text?: string | undefined;
} & ApiPhilosophySharedTypeShape13 & ApiPhilosophySharedTypeShape20>;
export type EmbedProps = ApiPhilosophySharedTypeObject0<{
    /**
     * Alignself
     */
    alignSelf?: 'auto' | 'start' | 'end' | 'center' | 'baseline' | 'stretch' | null | undefined;
    /**
     * Alignment
     */
    alignment?: 'start' | 'center' | 'end' | null | undefined;
    /**
     * Allowfullscreen
     */
    allowFullScreen?: boolean | undefined;
    /**
     * Arialabel
     */
    ariaLabel?: string | null | undefined;
} & ApiPhilosophySharedTypeShape12 & {
    /**
     * Colormode
     */
    colorMode?: 'light' | 'dark' | null | undefined;
    /**
     * Cssclasses
     */
    cssClasses?: string | null | undefined;
} & ApiPhilosophySharedTypeShape2 & ApiPhilosophySharedTypeShape14 & {
    /**
     * Id
     */
    id: string;
} & ApiPhilosophySharedTypeShape0 & ApiPhilosophySharedTypeShape19 & {
    /**
     * Src
     */
    src?: string | undefined;
} & ApiPhilosophySharedTypeShape13 & ApiPhilosophySharedTypeShape22>;
export type EmptyContentRequest = {
    [key: string]: never;
};
export type FormLabelProps = ApiPhilosophySharedTypeObject0<ApiPhilosophySharedTypeShape10 & {
    /**
     * Colormode
     */
    colorMode?: 'light' | 'dark' | null | undefined;
    /**
     * Cssclasses
     */
    cssClasses?: string | null | undefined;
} & ApiPhilosophySharedTypeShape2 & ApiPhilosophySharedTypeShape16 & {
    /**
     * Format
     */
    format: 'plain' | 'html';
    /**
     * Heightvalue
     */
    heightValue?: 'auto' | '25' | '50' | '75' | '100' | null | undefined;
    /**
     * Htmlfor
     */
    htmlFor?: string | null | undefined;
    /**
     * Id
     */
    id: string;
} & ApiPhilosophySharedTypeShape0 & ApiPhilosophySharedTypeShape19 & {
    /**
     * Text
     */
    text: string;
} & ApiPhilosophySharedTypeShape13 & {
    /**
     * Verticalalign
     */
    verticalAlign?: 'baseline' | 'top' | 'middle' | 'bottom' | null | undefined;
    /**
     * Widthvalue
     */
    widthValue?: 'auto' | '25' | '50' | '75' | '100' | null | undefined;
}>;
export type GroupProps = ApiPhilosophySharedTypeObject0<ApiPhilosophySharedTypeShape10 & {
    /**
     * Colormode
     */
    colorMode?: 'light' | 'dark' | null | undefined;
    /**
     * Cssclasses
     */
    cssClasses?: string | null | undefined;
} & ApiPhilosophySharedTypeShape2 & {
    /**
     * Element
     */
    element?: 'div' | 'section' | 'article' | 'aside' | 'form' | 'fieldset' | 'nav' | 'ul' | 'li' | undefined;
} & ApiPhilosophySharedTypeShape14 & {
    /**
     * Id
     */
    id: string;
} & ApiPhilosophySharedTypeShape0 & ApiPhilosophySharedTypeShape19 & ApiPhilosophySharedTypeShape13 & {
    /**
     * Verticalalign
     */
    verticalAlign?: 'baseline' | 'top' | 'middle' | 'bottom' | null | undefined;
    /**
     * Widthvalue
     */
    widthValue?: 'auto' | '25' | '50' | '75' | '100' | null | undefined;
}>;
export type InputGroupProps = ApiPhilosophySharedTypeObject0<ApiPhilosophySharedTypeShape10 & {
    /**
     * Colormode
     */
    colorMode?: 'light' | 'dark' | null | undefined;
    /**
     * Cssclasses
     */
    cssClasses?: string | null | undefined;
} & ApiPhilosophySharedTypeShape2 & ApiPhilosophySharedTypeShape14 & {
    /**
     * Id
     */
    id: string;
} & ApiPhilosophySharedTypeShape0 & ApiPhilosophySharedTypeShape21 & ApiPhilosophySharedTypeShape13 & {
    /**
     * Verticalalign
     */
    verticalAlign?: 'baseline' | 'top' | 'middle' | 'bottom' | null | undefined;
    /**
     * Widthvalue
     */
    widthValue?: 'auto' | '25' | '50' | '75' | '100' | null | undefined;
}>;
export type InteractionBlock = SlideFormControl | SlideFormSelect | SlideFormRange | SlideGroup | SlideRatio | SlideAccordion | SlideAccordionItem | SlideTabs | SlideTab | SlideButton | SlideButtonGroup | SlideReveal | SlideTooltip | SlidePopover | SlideCarousel | SlideCarouselItem | SlideProgress | SlideModal | SlideOffcanvas | SlideDropdown | SlideToast | SlidePracticeInput | SlidePracticeSelect | SlidePracticeCheck | SlidePracticeRange | SlideBreadcrumb | SlideBreadcrumbItem | SlideVideo | SlideAudio | SlideEmbed | SlideDropdownItem;
export type JsonObjectInput = {
    [key: string]: JsonValueInput;
};
export type JsonObjectOutput = {
    [key: string]: JsonValueOutput;
};
export type JsonValueInput = string | number | boolean | Array<JsonValueInput> | {
    [key: string]: JsonValueInput;
} | null;
export type JsonValueOutput = string | number | boolean | Array<JsonValueOutput> | {
    [key: string]: JsonValueOutput;
} | null;
export type LessonSimulatorSource = ({
    kind: 'staff-release';
} & LessonSimulatorStaffReleaseSource) | ({
    kind: 'staff-draft';
} & LessonSimulatorStaffDraftSource) | ({
    kind: 'workspace-template';
} & LessonSimulatorWorkspaceTemplateSource);
export type LessonSimulatorStaffDraftSource = {
    /**
     * Draft Id
     */
    draft_id: string;
    /**
     * Kind
     */
    kind: 'staff-draft';
    /**
     * Name
     */
    name: string;
    /**
     * Template Id
     */
    template_id: string;
    /**
     * Updated At
     */
    updated_at: string;
};
export type LessonSimulatorStaffReleaseSource = ApiPhilosophySharedTypeObject0<{
    /**
     * Digest
     */
    digest: string;
    /**
     * Kind
     */
    kind: 'staff-release';
    /**
     * Name
     */
    name: string;
} & ApiPhilosophySharedTypeShape38>;
export type LessonSimulatorWorkspaceTemplateSource = {
    /**
     * Key
     */
    key: string;
    /**
     * Kind
     */
    kind: 'workspace-template';
    /**
     * Name
     */
    name: string;
    template_id: string;
    /**
     * Tenant Id
     */
    tenant_id: string;
    /**
     * Updated On
     */
    updated_on: string;
};
export type LessonSlide = {
    /**
     * Body
     */
    body: string;
    /**
     * Durationms
     */
    durationMs: number;
    /**
     * Events
     */
    events: Array<SlideTimelineEvent>;
    /**
     * Id
     */
    id: string;
    /**
     * Note
     */
    note: string;
    /**
     * Title
     */
    title: string;
    /**
     * Transition
     */
    transition: 'none' | 'fade' | 'slide' | 'zoom';
};
export type LessonSlideDocumentInput = {
    /**
     * Content
     */
    content: {
        [key: string]: PuckSlideContentInput;
    };
    lesson: SlideLesson;
    narration: SlideNarration;
    simulator: JsonObjectInput;
    simulator_content?: JsonObjectInput | null | undefined;
    simulator_source?: LessonSimulatorSource | null | undefined;
    /**
     * Version
     */
    version: 3;
};
export type LessonSlideDocumentOutput = {
    /**
     * Content
     */
    content: {
        [key: string]: PuckSlideContentOutput;
    };
    lesson: SlideLesson;
    narration: SlideNarration;
    simulator: JsonObjectOutput;
    simulator_content?: JsonObjectOutput | null | undefined;
    simulator_source?: LessonSimulatorSource | null | undefined;
    /**
     * Version
     */
    version: 3;
};
export type LessonTopicSnapshotWire = ApiPhilosophySharedTypeObject0<ApiPhilosophySharedTypeShape68 & {
    topic_id: string;
}>;
export type ListGroupItemProps = ApiPhilosophySharedTypeObject0<{
    /**
     * Active
     */
    active?: boolean | undefined;
} & ApiPhilosophySharedTypeShape10 & ApiPhilosophySharedTypeShape25 & ApiPhilosophySharedTypeShape2 & ApiPhilosophySharedTypeShape14 & {
    /**
     * Id
     */
    id: string;
} & ApiPhilosophySharedTypeShape0 & ApiPhilosophySharedTypeShape19 & ApiPhilosophySharedTypeShape13 & ApiPhilosophySharedTypeShape43>;
export type ListGroupProps = ApiPhilosophySharedTypeObject0<ApiPhilosophySharedTypeShape10 & {
    /**
     * Colormode
     */
    colorMode?: 'light' | 'dark' | null | undefined;
    /**
     * Cssclasses
     */
    cssClasses?: string | null | undefined;
} & ApiPhilosophySharedTypeShape2 & ApiPhilosophySharedTypeShape63 & ApiPhilosophySharedTypeShape17 & {
    /**
     * Horizontal
     */
    horizontal?: boolean | undefined;
    /**
     * Horizontalbreakpoint
     */
    horizontalBreakpoint?: 'sm' | 'md' | 'lg' | 'xl' | 'xxl' | null | undefined;
    /**
     * Id
     */
    id: string;
} & ApiPhilosophySharedTypeShape5 & {
    /**
     * Numbered
     */
    numbered?: boolean | undefined;
} & ApiPhilosophySharedTypeShape1 & ApiPhilosophySharedTypeShape19 & ApiPhilosophySharedTypeShape13 & {
    /**
     * Verticalalign
     */
    verticalAlign?: 'baseline' | 'top' | 'middle' | 'bottom' | null | undefined;
    /**
     * Widthvalue
     */
    widthValue?: 'auto' | '25' | '50' | '75' | '100' | null | undefined;
}>;
export type ModalProps = ApiPhilosophySharedTypeObject0<ApiPhilosophySharedTypeShape10 & {
    /**
     * Centered
     */
    centered?: boolean | undefined;
    /**
     * Closebutton
     */
    closeButton?: boolean | undefined;
} & ApiPhilosophySharedTypeShape33 & ApiPhilosophySharedTypeShape2 & ApiPhilosophySharedTypeShape14 & {
    /**
     * Id
     */
    id: string;
    /**
     * Inline
     */
    inline?: boolean | null | undefined;
} & ApiPhilosophySharedTypeShape0 & {
    /**
     * Rounded
     */
    rounded?: '0' | '1' | '2' | '3' | '4' | '5' | 'circle' | 'pill' | null | undefined;
    /**
     * Scrollable
     */
    scrollable?: boolean | undefined;
    /**
     * Shadow
     */
    shadow?: 'none' | 'sm' | 'normal' | 'lg' | null | undefined;
    /**
     * Size
     */
    size?: 'sm' | 'lg' | 'xl' | 'fullscreen' | undefined;
    /**
     * Spacing
     */
    spacing?: 'compact' | 'normal' | 'relaxed' | null | undefined;
} & ApiPhilosophySharedTypeShape13 & ApiPhilosophySharedTypeShape22>;
export type NavbarProps = ApiPhilosophySharedTypeObject0<ApiPhilosophySharedTypeShape10 & {
    /**
     * Colormode
     */
    colorMode?: 'light' | 'dark' | null | undefined;
    /**
     * Cssclasses
     */
    cssClasses?: string | null | undefined;
} & ApiPhilosophySharedTypeShape2 & {
    /**
     * Expand
     */
    expand?: 'sm' | 'md' | 'lg' | 'xl' | 'xxl' | undefined;
} & ApiPhilosophySharedTypeShape14 & {
    /**
     * Id
     */
    id: string;
} & ApiPhilosophySharedTypeShape0 & ApiPhilosophySharedTypeShape19 & ApiPhilosophySharedTypeShape13 & {
    /**
     * Verticalalign
     */
    verticalAlign?: 'baseline' | 'top' | 'middle' | 'bottom' | null | undefined;
    /**
     * Widthvalue
     */
    widthValue?: 'auto' | '25' | '50' | '75' | '100' | null | undefined;
}>;
export type NavigationLinkProps = ApiPhilosophySharedTypeObject0<{
    /**
     * Active
     */
    active?: boolean | undefined;
} & ApiPhilosophySharedTypeShape10 & ApiPhilosophySharedTypeShape25 & ApiPhilosophySharedTypeShape2 & {
    /**
     * Eventkey
     */
    eventKey?: string | null | undefined;
} & ApiPhilosophySharedTypeShape14 & {
    /**
     * Href
     */
    href?: string | undefined;
    /**
     * Id
     */
    id: string;
} & ApiPhilosophySharedTypeShape0 & ApiPhilosophySharedTypeShape19 & {
    /**
     * Text
     */
    text?: string | undefined;
} & ApiPhilosophySharedTypeShape13 & {
    /**
     * Verticalalign
     */
    verticalAlign?: 'baseline' | 'top' | 'middle' | 'bottom' | null | undefined;
    /**
     * Widthvalue
     */
    widthValue?: 'auto' | '25' | '50' | '75' | '100' | null | undefined;
}>;
export type NavigationProps = ApiPhilosophySharedTypeObject0<ApiPhilosophySharedTypeShape10 & ApiPhilosophySharedTypeShape32 & ApiPhilosophySharedTypeShape2 & ApiPhilosophySharedTypeShape14 & {
    /**
     * Id
     */
    id: string;
} & ApiPhilosophySharedTypeShape5 & {
    /**
     * Navbar
     */
    navbar?: boolean | undefined;
} & ApiPhilosophySharedTypeShape1 & ApiPhilosophySharedTypeShape19 & ApiPhilosophySharedTypeShape13 & {
    /**
     * Variant
     */
    variant?: 'tabs' | 'pills' | 'underline' | null | undefined;
} & ApiPhilosophySharedTypeShape53>;
export type OffcanvasProps = ApiPhilosophySharedTypeObject0<ApiPhilosophySharedTypeShape18 & {
    /**
     * Backdrop
     */
    backdrop?: boolean | undefined;
} & ApiPhilosophySharedTypeShape12 & {
    /**
     * Closebutton
     */
    closeButton?: boolean | undefined;
} & ApiPhilosophySharedTypeShape33 & ApiPhilosophySharedTypeShape2 & ApiPhilosophySharedTypeShape14 & {
    /**
     * Id
     */
    id: string;
} & ApiPhilosophySharedTypeShape0 & {
    /**
     * Placement
     */
    placement?: 'start' | 'end' | 'top' | 'bottom' | undefined;
} & ApiPhilosophySharedTypeShape19 & ApiPhilosophySharedTypeShape13 & ApiPhilosophySharedTypeShape22>;
export type OutcomePage = ApiPhilosophySharedTypeObject0<{
    /**
     * Items
     */
    items: Array<OutcomeRecord>;
    links: CollectionLinks;
} & ApiPhilosophySharedTypeShape24>;
export type OutcomeRecord = ApiPhilosophySharedTypeObject0<{
    /**
     * Color
     */
    color: string;
    id: string;
} & ApiPhilosophySharedTypeShape61>;
export type OutcomeValues = ApiPhilosophySharedTypeObject0<{
    /**
     * Color
     */
    color: string;
} & ApiPhilosophySharedTypeShape61>;
export type PaginationItemProps = ApiPhilosophySharedTypeObject0<{
    /**
     * Active
     */
    active?: boolean | undefined;
} & ApiPhilosophySharedTypeShape10 & ApiPhilosophySharedTypeShape25 & ApiPhilosophySharedTypeShape2 & ApiPhilosophySharedTypeShape14 & {
    /**
     * Id
     */
    id: string;
} & ApiPhilosophySharedTypeShape0 & ApiPhilosophySharedTypeShape19 & {
    /**
     * Text
     */
    text?: string | undefined;
} & ApiPhilosophySharedTypeShape13 & {
    /**
     * Verticalalign
     */
    verticalAlign?: 'baseline' | 'top' | 'middle' | 'bottom' | null | undefined;
    /**
     * Widthvalue
     */
    widthValue?: 'auto' | '25' | '50' | '75' | '100' | null | undefined;
}>;
export type PaginationProps = ApiPhilosophySharedTypeObject0<ApiPhilosophySharedTypeShape10 & {
    /**
     * Colormode
     */
    colorMode?: 'light' | 'dark' | null | undefined;
    /**
     * Cssclasses
     */
    cssClasses?: string | null | undefined;
} & ApiPhilosophySharedTypeShape2 & ApiPhilosophySharedTypeShape14 & {
    /**
     * Id
     */
    id: string;
} & ApiPhilosophySharedTypeShape0 & ApiPhilosophySharedTypeShape21 & ApiPhilosophySharedTypeShape13 & {
    /**
     * Verticalalign
     */
    verticalAlign?: 'baseline' | 'top' | 'middle' | 'bottom' | null | undefined;
    /**
     * Widthvalue
     */
    widthValue?: 'auto' | '25' | '50' | '75' | '100' | null | undefined;
}>;
export type PlaceholderButtonProps = ApiPhilosophySharedTypeObject0<ApiPhilosophySharedTypeShape45 & ApiPhilosophySharedTypeShape12 & {
    /**
     * Colormode
     */
    colorMode?: 'light' | 'dark' | null | undefined;
    /**
     * Cssclasses
     */
    cssClasses?: string | null | undefined;
} & ApiPhilosophySharedTypeShape2 & ApiPhilosophySharedTypeShape14 & {
    /**
     * Id
     */
    id: string;
    /**
     * Lg
     */
    lg?: number | null | undefined;
} & ApiPhilosophySharedTypeShape7 & ApiPhilosophySharedTypeShape65 & ApiPhilosophySharedTypeShape1 & {
    /**
     * Rounded
     */
    rounded?: '0' | '1' | '2' | '3' | '4' | '5' | 'circle' | 'pill' | null | undefined;
    /**
     * Shadow
     */
    shadow?: 'none' | 'sm' | 'normal' | 'lg' | null | undefined;
    /**
     * Size
     */
    size?: 'sm' | 'lg' | null | undefined;
    /**
     * Sm
     */
    sm?: number | null | undefined;
    /**
     * Spacing
     */
    spacing?: 'compact' | 'normal' | 'relaxed' | null | undefined;
} & ApiPhilosophySharedTypeShape13 & ApiPhilosophySharedTypeShape20 & ApiPhilosophySharedTypeShape69>;
export type PlaceholderProps = ApiPhilosophySharedTypeObject0<ApiPhilosophySharedTypeShape45 & ApiPhilosophySharedTypeShape12 & {
    /**
     * Colormode
     */
    colorMode?: 'light' | 'dark' | null | undefined;
    /**
     * Cssclasses
     */
    cssClasses?: string | null | undefined;
} & ApiPhilosophySharedTypeShape2 & ApiPhilosophySharedTypeShape14 & {
    /**
     * Id
     */
    id: string;
    /**
     * Lg
     */
    lg?: number | null | undefined;
} & ApiPhilosophySharedTypeShape7 & ApiPhilosophySharedTypeShape65 & ApiPhilosophySharedTypeShape1 & {
    /**
     * Rounded
     */
    rounded?: '0' | '1' | '2' | '3' | '4' | '5' | 'circle' | 'pill' | null | undefined;
    /**
     * Shadow
     */
    shadow?: 'none' | 'sm' | 'normal' | 'lg' | null | undefined;
    /**
     * Size
     */
    size?: 'xs' | 'sm' | 'lg' | null | undefined;
    /**
     * Sm
     */
    sm?: number | null | undefined;
    /**
     * Spacing
     */
    spacing?: 'compact' | 'normal' | 'relaxed' | null | undefined;
} & ApiPhilosophySharedTypeShape13 & ApiPhilosophySharedTypeShape20 & ApiPhilosophySharedTypeShape69>;
export type PopoverProps = ApiPhilosophySharedTypeObject0<ApiPhilosophySharedTypeShape10 & {
    /**
     * Colormode
     */
    colorMode?: 'light' | 'dark' | null | undefined;
    /**
     * Cssclasses
     */
    cssClasses?: string | null | undefined;
} & ApiPhilosophySharedTypeShape2 & ApiPhilosophySharedTypeShape14 & {
    /**
     * Id
     */
    id: string;
} & ApiPhilosophySharedTypeShape0 & {
    /**
     * Placement
     */
    placement?: 'top' | 'bottom' | 'start' | 'end' | undefined;
} & ApiPhilosophySharedTypeShape19 & {
    /**
     * Text
     */
    text?: string | undefined;
} & ApiPhilosophySharedTypeShape13 & {
    /**
     * Title
     */
    title?: string | undefined;
} & ApiPhilosophySharedTypeShape51>;
export type PracticeCheckProps = ApiPhilosophySharedTypeObject0<ApiPhilosophySharedTypeShape10 & {
    /**
     * Colormode
     */
    colorMode?: 'light' | 'dark' | null | undefined;
    /**
     * Cssclasses
     */
    cssClasses?: string | null | undefined;
    /**
     * Defaultchecked
     */
    defaultChecked?: boolean | undefined;
    /**
     * Disabled
     */
    disabled?: boolean | undefined;
} & ApiPhilosophySharedTypeShape2 & ApiPhilosophySharedTypeShape14 & {
    /**
     * Id
     */
    id: string;
    /**
     * Label
     */
    label?: string | undefined;
} & ApiPhilosophySharedTypeShape5 & {
    /**
     * Name
     */
    name?: string | undefined;
} & ApiPhilosophySharedTypeShape1 & ApiPhilosophySharedTypeShape19 & ApiPhilosophySharedTypeShape13 & {
    /**
     * Type
     */
    type?: 'checkbox' | 'switch' | 'radio' | undefined;
    /**
     * Verticalalign
     */
    verticalAlign?: 'baseline' | 'top' | 'middle' | 'bottom' | null | undefined;
    /**
     * Widthvalue
     */
    widthValue?: 'auto' | '25' | '50' | '75' | '100' | null | undefined;
}>;
export type PracticeInputProps = ApiPhilosophySharedTypeObject0<ApiPhilosophySharedTypeShape10 & {
    /**
     * Colormode
     */
    colorMode?: 'light' | 'dark' | null | undefined;
    /**
     * Controlonly
     */
    controlOnly?: boolean | null | undefined;
} & ApiPhilosophySharedTypeShape62 & ApiPhilosophySharedTypeShape2 & {
    /**
     * Feedback
     */
    feedback?: string | null | undefined;
    /**
     * Flexgrow
     */
    flexGrow?: boolean | null | undefined;
    /**
     * Flexshrink
     */
    flexShrink?: boolean | null | undefined;
    /**
     * Floating
     */
    floating?: boolean | null | undefined;
} & ApiPhilosophySharedTypeShape17 & {
    /**
     * Helptext
     */
    helpText?: string | null | undefined;
    /**
     * Id
     */
    id: string;
    /**
     * Label
     */
    label?: string | undefined;
} & ApiPhilosophySharedTypeShape0 & {
    /**
     * Placeholder
     */
    placeholder?: string | undefined;
    /**
     * Plaintext
     */
    plaintext?: boolean | null | undefined;
    /**
     * Readonly
     */
    readOnly?: boolean | null | undefined;
    /**
     * Required
     */
    required?: boolean | undefined;
    /**
     * Rounded
     */
    rounded?: '0' | '1' | '2' | '3' | '4' | '5' | 'circle' | 'pill' | null | undefined;
    /**
     * Rows
     */
    rows?: number | null | undefined;
    /**
     * Shadow
     */
    shadow?: 'none' | 'sm' | 'normal' | 'lg' | null | undefined;
    /**
     * Size
     */
    size?: 'sm' | 'lg' | null | undefined;
    /**
     * Spacing
     */
    spacing?: 'compact' | 'normal' | 'relaxed' | null | undefined;
} & ApiPhilosophySharedTypeShape13 & {
    /**
     * Type
     */
    type?: 'text' | 'email' | 'number' | 'textarea' | 'password' | 'file' | 'search' | undefined;
    /**
     * Validation
     */
    validation?: 'valid' | 'invalid' | null | undefined;
    /**
     * Verticalalign
     */
    verticalAlign?: 'baseline' | 'top' | 'middle' | 'bottom' | null | undefined;
    /**
     * Widthvalue
     */
    widthValue?: 'auto' | '25' | '50' | '75' | '100' | null | undefined;
}>;
export type PracticeOption = {
    /**
     * Disabled
     */
    disabled?: boolean | undefined;
    /**
     * Label
     */
    label: string;
    /**
     * Value
     */
    value: string;
};
export type PracticeRangeProps = ApiPhilosophySharedTypeObject0<ApiPhilosophySharedTypeShape10 & {
    /**
     * Colormode
     */
    colorMode?: 'light' | 'dark' | null | undefined;
    /**
     * Cssclasses
     */
    cssClasses?: string | null | undefined;
    /**
     * Defaultvalue
     */
    defaultValue?: number | undefined;
    /**
     * Disabled
     */
    disabled?: boolean | undefined;
} & ApiPhilosophySharedTypeShape2 & ApiPhilosophySharedTypeShape14 & {
    /**
     * Id
     */
    id: string;
    /**
     * Label
     */
    label?: string | undefined;
} & ApiPhilosophySharedTypeShape9 & ApiPhilosophySharedTypeShape48 & ApiPhilosophySharedTypeShape1 & ApiPhilosophySharedTypeShape19 & {
    /**
     * Step
     */
    step?: number | undefined;
} & ApiPhilosophySharedTypeShape13 & {
    /**
     * Verticalalign
     */
    verticalAlign?: 'baseline' | 'top' | 'middle' | 'bottom' | null | undefined;
    /**
     * Widthvalue
     */
    widthValue?: 'auto' | '25' | '50' | '75' | '100' | null | undefined;
}>;
export type PracticeSelectProps = ApiPhilosophySharedTypeObject0<ApiPhilosophySharedTypeShape10 & {
    /**
     * Colormode
     */
    colorMode?: 'light' | 'dark' | null | undefined;
} & ApiPhilosophySharedTypeShape62 & ApiPhilosophySharedTypeShape2 & ApiPhilosophySharedTypeShape14 & {
    /**
     * Id
     */
    id: string;
    /**
     * Label
     */
    label?: string | undefined;
} & ApiPhilosophySharedTypeShape5 & {
    /**
     * Multiple
     */
    multiple?: boolean | null | undefined;
    /**
     * Objectposition
     */
    objectPosition?: 'center' | 'top' | 'bottom' | 'left' | 'right' | null | undefined;
    /**
     * Opacity
     */
    opacity?: number | null | undefined;
    /**
     * Options
     */
    options?: Array<PracticeOption> | undefined;
} & ApiPhilosophySharedTypeShape3 & {
    /**
     * Required
     */
    required?: boolean | undefined;
} & ApiPhilosophySharedTypeShape21 & ApiPhilosophySharedTypeShape13 & {
    /**
     * Verticalalign
     */
    verticalAlign?: 'baseline' | 'top' | 'middle' | 'bottom' | null | undefined;
    /**
     * Widthvalue
     */
    widthValue?: 'auto' | '25' | '50' | '75' | '100' | null | undefined;
}>;
export type ProgressProps = ApiPhilosophySharedTypeObject0<{
    /**
     * Alignself
     */
    alignSelf?: 'auto' | 'start' | 'end' | 'center' | 'baseline' | 'stretch' | null | undefined;
    /**
     * Alignment
     */
    alignment?: 'start' | 'center' | 'end' | null | undefined;
    /**
     * Animated
     */
    animated?: boolean | undefined;
    /**
     * Arialabel
     */
    ariaLabel?: string | null | undefined;
} & ApiPhilosophySharedTypeShape12 & {
    /**
     * Colormode
     */
    colorMode?: 'light' | 'dark' | null | undefined;
    /**
     * Cssclasses
     */
    cssClasses?: string | null | undefined;
} & ApiPhilosophySharedTypeShape2 & ApiPhilosophySharedTypeShape14 & {
    /**
     * Id
     */
    id: string;
    /**
     * Label
     */
    label?: string | undefined;
} & ApiPhilosophySharedTypeShape9 & ApiPhilosophySharedTypeShape48 & ApiPhilosophySharedTypeShape1 & ApiPhilosophySharedTypeShape19 & {
    /**
     * Striped
     */
    striped?: boolean | undefined;
} & ApiPhilosophySharedTypeShape13 & {
    /**
     * Value
     */
    value?: number | undefined;
} & ApiPhilosophySharedTypeShape20>;
export type PuckRootInput = {
    props: PuckRootPropsInput;
};
export type PuckRootOutput = {
    props: PuckRootPropsOutput;
};
export type PuckRootPropsInput = {
    container?: SlideRootContainer | null | undefined;
    simulator: SlideSimulatorLayoutInput;
    /**
     * Title
     */
    title: string;
};
export type PuckRootPropsOutput = {
    container?: SlideRootContainer | null | undefined;
    simulator: SlideSimulatorLayoutOutput;
    /**
     * Title
     */
    title: string;
};
export type PuckSlideContentInput = {
    /**
     * Content
     */
    content: Array<SlideHeading | SlideParagraph | SlideCallout | SlideImage | SlideRow | SlideColumn | BootstrapBlock | InteractionBlock>;
    root: PuckRootInput;
};
export type PuckSlideContentOutput = {
    /**
     * Content
     */
    content: Array<SlideHeading | SlideParagraph | SlideCallout | SlideImage | SlideRow | SlideColumn | BootstrapBlock | InteractionBlock>;
    root: PuckRootOutput;
};
export type RatioProps = ApiPhilosophySharedTypeObject0<ApiPhilosophySharedTypeShape18 & {
    /**
     * Aspectratio
     */
    aspectRatio?: '1x1' | '4x3' | '16x9' | '21x9' | undefined;
} & ApiPhilosophySharedTypeShape12 & {
    /**
     * Colormode
     */
    colorMode?: 'light' | 'dark' | null | undefined;
    /**
     * Cssclasses
     */
    cssClasses?: string | null | undefined;
} & ApiPhilosophySharedTypeShape2 & ApiPhilosophySharedTypeShape14 & {
    /**
     * Id
     */
    id: string;
} & ApiPhilosophySharedTypeShape0 & ApiPhilosophySharedTypeShape19 & ApiPhilosophySharedTypeShape13 & {
    /**
     * Verticalalign
     */
    verticalAlign?: 'baseline' | 'top' | 'middle' | 'bottom' | null | undefined;
    /**
     * Widthvalue
     */
    widthValue?: 'auto' | '25' | '50' | '75' | '100' | null | undefined;
}>;
export type RelationStatus = {
    /**
     * All
     */
    all: boolean;
    /**
     * Any
     */
    any: boolean;
    /**
     * Count
     */
    count: number;
    /**
     * Pending
     */
    pending?: string | null | undefined;
    /**
     * Total
     */
    total: number;
};
export type RelationStatusSummary = {
    /**
     * Total
     */
    total: number;
};
export type RevealProps = ApiPhilosophySharedTypeObject0<ApiPhilosophySharedTypeShape10 & ApiPhilosophySharedTypeShape33 & ApiPhilosophySharedTypeShape2 & ApiPhilosophySharedTypeShape14 & {
    /**
     * Id
     */
    id: string;
} & ApiPhilosophySharedTypeShape0 & ApiPhilosophySharedTypeShape19 & ApiPhilosophySharedTypeShape13 & {
    /**
     * Verticalalign
     */
    verticalAlign?: 'baseline' | 'top' | 'middle' | 'bottom' | null | undefined;
    /**
     * Widthvalue
     */
    widthValue?: 'auto' | '25' | '50' | '75' | '100' | null | undefined;
}>;
export type RichTextProps = ApiPhilosophySharedTypeObject0<ApiPhilosophySharedTypeShape10 & {
    /**
     * Colormode
     */
    colorMode?: 'light' | 'dark' | null | undefined;
    /**
     * Cssclasses
     */
    cssClasses?: string | null | undefined;
} & ApiPhilosophySharedTypeShape2 & ApiPhilosophySharedTypeShape16 & ApiPhilosophySharedTypeShape35 & ApiPhilosophySharedTypeShape0 & ApiPhilosophySharedTypeShape19 & {
    /**
     * Text
     */
    text: string;
} & ApiPhilosophySharedTypeShape13 & {
    /**
     * Verticalalign
     */
    verticalAlign?: 'baseline' | 'top' | 'middle' | 'bottom' | null | undefined;
    /**
     * Widthvalue
     */
    widthValue?: 'auto' | '25' | '50' | '75' | '100' | null | undefined;
}>;
export type SemanticTextProps = ApiPhilosophySharedTypeObject0<ApiPhilosophySharedTypeShape10 & {
    /**
     * Colormode
     */
    colorMode?: 'light' | 'dark' | null | undefined;
    /**
     * Cssclasses
     */
    cssClasses?: string | null | undefined;
} & ApiPhilosophySharedTypeShape2 & {
    /**
     * Element
     */
    element: 'p' | 'h1' | 'h2' | 'h3' | 'h4' | 'h5' | 'h6' | 'div' | 'span' | 'lead' | 'legend' | 'label' | 'small';
} & ApiPhilosophySharedTypeShape16 & ApiPhilosophySharedTypeShape35 & ApiPhilosophySharedTypeShape0 & ApiPhilosophySharedTypeShape19 & {
    /**
     * Text
     */
    text: string;
} & ApiPhilosophySharedTypeShape13 & {
    /**
     * Verticalalign
     */
    verticalAlign?: 'baseline' | 'top' | 'middle' | 'bottom' | null | undefined;
    /**
     * Widthvalue
     */
    widthValue?: 'auto' | '25' | '50' | '75' | '100' | null | undefined;
}>;
export type SlideAccordion = {
    props: AccordionProps;
    /**
     * Type
     */
    type: 'Accordion';
};
export type SlideAccordionItem = {
    props: AccordionItemProps;
    /**
     * Type
     */
    type: 'AccordionItem';
};
export type SlideAlert = {
    props: AlertProps;
    /**
     * Type
     */
    type: 'Alert';
};
export type SlideAudio = {
    props: AudioProps;
    /**
     * Type
     */
    type: 'Audio';
};
export type SlideBadge = {
    props: BadgeProps;
    /**
     * Type
     */
    type: 'Badge';
};
export type SlideBlockquote = {
    props: BootstrapProps;
    /**
     * Type
     */
    type: 'Blockquote';
};
export type SlideBreadcrumb = {
    props: BreadcrumbProps;
    /**
     * Type
     */
    type: 'Breadcrumb';
};
export type SlideBreadcrumbItem = {
    props: BreadcrumbItemProps;
    /**
     * Type
     */
    type: 'BreadcrumbItem';
};
export type SlideButton = {
    props: ButtonProps;
    /**
     * Type
     */
    type: 'Button';
};
export type SlideButtonGroup = {
    props: ButtonGroupProps;
    /**
     * Type
     */
    type: 'ButtonGroup';
};
export type SlideCallout = {
    props: SlideCalloutProps;
    /**
     * Type
     */
    type: 'Callout';
};
export type SlideCalloutProps = ApiPhilosophySharedTypeObject0<ApiPhilosophySharedTypeShape10 & ApiPhilosophySharedTypeShape2 & ApiPhilosophySharedTypeShape14 & {
    /**
     * Hideafterseconds
     */
    hideAfterSeconds: number;
    /**
     * Id
     */
    id: string;
} & ApiPhilosophySharedTypeShape0 & {
    /**
     * Rounded
     */
    rounded?: '0' | '1' | '2' | '3' | '4' | '5' | 'circle' | 'pill' | null | undefined;
    /**
     * Shadow
     */
    shadow?: 'none' | 'sm' | 'normal' | 'lg' | null | undefined;
    /**
     * Showafterseconds
     */
    showAfterSeconds: number;
    /**
     * Spacing
     */
    spacing?: 'compact' | 'normal' | 'relaxed' | null | undefined;
    /**
     * Text
     */
    text: string;
} & ApiPhilosophySharedTypeShape13 & {
    /**
     * Variant
     */
    variant?: 'primary' | 'secondary' | 'success' | 'info' | 'warning' | 'danger' | null | undefined;
    /**
     * Verticalalign
     */
    verticalAlign?: 'baseline' | 'top' | 'middle' | 'bottom' | null | undefined;
    /**
     * Widthvalue
     */
    widthValue?: 'auto' | '25' | '50' | '75' | '100' | null | undefined;
}>;
export type SlideCard = {
    props: BootstrapProps;
    /**
     * Type
     */
    type: 'Card';
};
export type SlideCardBody = {
    props: BootstrapProps;
    /**
     * Type
     */
    type: 'CardBody';
};
export type SlideCardFooter = {
    props: BootstrapProps;
    /**
     * Type
     */
    type: 'CardFooter';
};
export type SlideCardGroup = {
    props: BootstrapProps;
    /**
     * Type
     */
    type: 'CardGroup';
};
export type SlideCardHeader = {
    props: BootstrapProps;
    /**
     * Type
     */
    type: 'CardHeader';
};
export type SlideCardImage = {
    props: CardImageProps;
    /**
     * Type
     */
    type: 'CardImage';
};
export type SlideCardImageOverlay = {
    props: BootstrapProps;
    /**
     * Type
     */
    type: 'CardImageOverlay';
};
export type SlideCardLink = {
    props: CardLinkProps;
    /**
     * Type
     */
    type: 'CardLink';
};
export type SlideCardSubtitle = {
    props: CardSubtitleProps;
    /**
     * Type
     */
    type: 'CardSubtitle';
};
export type SlideCardText = {
    props: RichTextProps;
    /**
     * Type
     */
    type: 'CardText';
};
export type SlideCardTitle = {
    props: CardTitleProps;
    /**
     * Type
     */
    type: 'CardTitle';
};
export type SlideCarousel = {
    props: CarouselProps;
    /**
     * Type
     */
    type: 'Carousel';
};
export type SlideCarouselItem = {
    props: CarouselItemProps;
    /**
     * Type
     */
    type: 'CarouselItem';
};
export type SlideCite = {
    props: BootstrapProps;
    /**
     * Type
     */
    type: 'Cite';
};
export type SlideCloseButton = {
    props: CloseButtonProps;
    /**
     * Type
     */
    type: 'CloseButton';
};
export type SlideColumn = {
    props: SlideColumnProps;
    /**
     * Type
     */
    type: 'Column';
};
export type SlideColumnProps = ApiPhilosophySharedTypeObject0<ApiPhilosophySharedTypeShape10 & {
    /**
     * Colormode
     */
    colorMode?: 'light' | 'dark' | null | undefined;
    /**
     * Cssclasses
     */
    cssClasses?: string | null | undefined;
} & ApiPhilosophySharedTypeShape2 & {
    /**
     * Extraextralargeoffset
     */
    extraExtraLargeOffset?: number | null | undefined;
    /**
     * Extraextralargeorder
     */
    extraExtraLargeOrder?: number | null | undefined;
    /**
     * Extraextralargewidth
     */
    extraExtraLargeWidth?: number | null | undefined;
    /**
     * Extraextralargewidthmode
     */
    extraExtraLargeWidthMode?: 'fixed' | 'equal' | 'auto' | null | undefined;
    /**
     * Extralargeoffset
     */
    extraLargeOffset?: number | null | undefined;
    /**
     * Extralargeorder
     */
    extraLargeOrder?: number | null | undefined;
    /**
     * Extralargewidth
     */
    extraLargeWidth?: number | null | undefined;
    /**
     * Extralargewidthmode
     */
    extraLargeWidthMode?: 'fixed' | 'equal' | 'auto' | null | undefined;
} & ApiPhilosophySharedTypeShape14 & {
    /**
     * Id
     */
    id: string;
    /**
     * Largeoffset
     */
    largeOffset?: number | null | undefined;
    /**
     * Largeorder
     */
    largeOrder?: number | null | undefined;
    /**
     * Largewidth
     */
    largeWidth?: number | null | undefined;
    /**
     * Largewidthmode
     */
    largeWidthMode?: 'fixed' | 'equal' | 'auto' | null | undefined;
} & ApiPhilosophySharedTypeShape7 & {
    /**
     * Mediumoffset
     */
    mediumOffset?: number | null | undefined;
    /**
     * Mediumorder
     */
    mediumOrder?: number | null | undefined;
    /**
     * Mediumwidth
     */
    mediumWidth?: number | null | undefined;
    /**
     * Mediumwidthmode
     */
    mediumWidthMode?: 'fixed' | 'equal' | 'auto' | null | undefined;
    /**
     * Minheight
     */
    minHeight?: string | null | undefined;
    /**
     * Minwidth
     */
    minWidth?: string | null | undefined;
    /**
     * Mobileoffset
     */
    mobileOffset?: number | null | undefined;
    /**
     * Mobileorder
     */
    mobileOrder?: number | null | undefined;
    /**
     * Mobilewidth
     */
    mobileWidth: number;
    /**
     * Mobilewidthmode
     */
    mobileWidthMode?: 'fixed' | 'equal' | 'auto' | null | undefined;
    /**
     * Objectposition
     */
    objectPosition?: 'center' | 'top' | 'bottom' | 'left' | 'right' | null | undefined;
    /**
     * Offset
     */
    offset?: number | null | undefined;
    /**
     * Opacity
     */
    opacity?: number | null | undefined;
    /**
     * Order
     */
    order?: number | null | undefined;
} & ApiPhilosophySharedTypeShape15 & ApiPhilosophySharedTypeShape11 & {
    /**
     * Parentid
     */
    parentId: string;
    /**
     * Rounded
     */
    rounded?: '0' | '1' | '2' | '3' | '4' | '5' | 'circle' | 'pill' | null | undefined;
    /**
     * Shadow
     */
    shadow?: 'none' | 'sm' | 'normal' | 'lg' | null | undefined;
    /**
     * Smalloffset
     */
    smallOffset?: number | null | undefined;
    /**
     * Smallorder
     */
    smallOrder?: number | null | undefined;
    /**
     * Smallwidth
     */
    smallWidth?: number | null | undefined;
    /**
     * Smallwidthmode
     */
    smallWidthMode?: 'fixed' | 'equal' | 'auto' | null | undefined;
    /**
     * Spacing
     */
    spacing?: 'compact' | 'normal' | 'relaxed' | null | undefined;
} & ApiPhilosophySharedTypeShape13 & {
    /**
     * Verticalalign
     */
    verticalAlign?: 'baseline' | 'top' | 'middle' | 'bottom' | null | undefined;
    /**
     * Width
     */
    width: number;
    /**
     * Widthmode
     */
    widthMode?: 'fixed' | 'equal' | 'auto' | null | undefined;
    /**
     * Widthvalue
     */
    widthValue?: 'auto' | '25' | '50' | '75' | '100' | null | undefined;
}>;
export type SlideContainer = {
    props: ContainerProps;
    /**
     * Type
     */
    type: 'Container';
};
export type SlideContentList = {
    props: ContentListProps;
    /**
     * Type
     */
    type: 'ContentList';
};
export type SlideContentListItem = {
    props: BootstrapProps;
    /**
     * Type
     */
    type: 'ContentListItem';
};
export type SlideCursorAnchor = SlideCursorComponentAnchor | SlideCursorScreenAnchor | SlideCursorRecordAnchor;
export type SlideCursorComponentAnchor = {
    /**
     * Componentid
     */
    componentId: string;
    /**
     * Kind
     */
    kind: 'component';
};
export type SlideCursorEvent = {
    /**
     * Atms
     */
    atMs: number;
    /**
     * Click
     */
    click: boolean;
    /**
     * Color
     */
    color: string;
    /**
     * Command
     */
    command: 'cursor';
    /**
     * Durationms
     */
    durationMs: number;
    from: SlideCursorAnchor;
    /**
     * Id
     */
    id: string;
    /**
     * Rotationdegrees
     */
    rotationDegrees: number;
    to: SlideCursorAnchor;
};
export type SlideCursorRecordAnchor = {
    /**
     * Anchor
     */
    anchor: 'email-row' | 'email-body' | 'conversation-row' | 'conversation-body' | 'contact-row' | 'contact-detail' | 'browser-page';
    /**
     * Kind
     */
    kind: 'simulator';
    /**
     * Recordid
     */
    recordId: string;
};
export type SlideCursorScreenAnchor = {
    /**
     * Anchor
     */
    anchor: 'screen' | 'home-control';
    /**
     * Kind
     */
    kind: 'simulator';
};
export type SlideDescriptionDetails = {
    props: BootstrapProps;
    /**
     * Type
     */
    type: 'DescriptionDetails';
};
export type SlideDescriptionList = {
    props: BootstrapProps;
    /**
     * Type
     */
    type: 'DescriptionList';
};
export type SlideDescriptionTerm = {
    props: BootstrapProps;
    /**
     * Type
     */
    type: 'DescriptionTerm';
};
export type SlideDivider = {
    props: DividerProps;
    /**
     * Type
     */
    type: 'Divider';
};
export type SlideDropdown = {
    props: DropdownProps;
    /**
     * Type
     */
    type: 'Dropdown';
};
export type SlideDropdownDivider = {
    props: BootstrapProps;
    /**
     * Type
     */
    type: 'DropdownDivider';
};
export type SlideDropdownHeader = {
    props: RichTextProps;
    /**
     * Type
     */
    type: 'DropdownHeader';
};
export type SlideDropdownItem = {
    props: DropdownItemProps;
    /**
     * Type
     */
    type: 'DropdownItem';
};
export type SlideEmbed = {
    props: EmbedProps;
    /**
     * Type
     */
    type: 'Embed';
};
export type SlideFigcaption = {
    props: BootstrapProps;
    /**
     * Type
     */
    type: 'Figcaption';
};
export type SlideFigure = {
    props: BootstrapProps;
    /**
     * Type
     */
    type: 'Figure';
};
export type SlideFormControl = {
    props: PracticeInputProps;
    /**
     * Type
     */
    type: 'FormControl';
};
export type SlideFormLabel = {
    props: FormLabelProps;
    /**
     * Type
     */
    type: 'FormLabel';
};
export type SlideFormRange = {
    props: PracticeRangeProps;
    /**
     * Type
     */
    type: 'FormRange';
};
export type SlideFormSelect = {
    props: PracticeSelectProps;
    /**
     * Type
     */
    type: 'FormSelect';
};
export type SlideGroup = {
    props: GroupProps;
    /**
     * Type
     */
    type: 'Group';
};
export type SlideHeading = {
    props: SlideHeadingProps;
    /**
     * Type
     */
    type: 'Heading';
};
export type SlideHeadingProps = ApiPhilosophySharedTypeObject0<ApiPhilosophySharedTypeShape10 & ApiPhilosophySharedTypeShape2 & ApiPhilosophySharedTypeShape14 & {
    /**
     * Id
     */
    id: string;
    /**
     * Level
     */
    level?: 1 | 2 | 3 | 4 | 5 | 6 | null | undefined;
} & ApiPhilosophySharedTypeShape0 & ApiPhilosophySharedTypeShape19 & {
    /**
     * Text
     */
    text: string;
} & ApiPhilosophySharedTypeShape13 & {
    /**
     * Verticalalign
     */
    verticalAlign?: 'baseline' | 'top' | 'middle' | 'bottom' | null | undefined;
    /**
     * Widthvalue
     */
    widthValue?: 'auto' | '25' | '50' | '75' | '100' | null | undefined;
}>;
export type SlideImage = {
    props: SlideImageProps;
    /**
     * Type
     */
    type: 'Image';
};
export type SlideImageProps = ApiPhilosophySharedTypeObject0<{
    /**
     * Alignself
     */
    alignSelf?: 'auto' | 'start' | 'end' | 'center' | 'baseline' | 'stretch' | null | undefined;
    /**
     * Alignment
     */
    alignment: 'start' | 'center' | 'end';
} & ApiPhilosophySharedTypeShape56 & ApiPhilosophySharedTypeShape12 & {
    /**
     * Caption
     */
    caption: string;
} & ApiPhilosophySharedTypeShape2 & ApiPhilosophySharedTypeShape14 & {
    /**
     * Id
     */
    id: string;
} & ApiPhilosophySharedTypeShape5 & {
    /**
     * Objectfit
     */
    objectFit?: 'contain' | 'cover' | 'fill' | 'scale-down' | 'none' | null | undefined;
} & ApiPhilosophySharedTypeShape1 & {
    /**
     * Rounded
     */
    rounded?: '0' | '1' | '2' | '3' | '4' | '5' | 'circle' | 'pill' | null | undefined;
    /**
     * Roundedcircle
     */
    roundedCircle?: boolean | null | undefined;
    /**
     * Shadow
     */
    shadow?: 'none' | 'sm' | 'normal' | 'lg' | null | undefined;
    /**
     * Size
     */
    size: 'small' | 'medium' | 'large' | 'full';
    /**
     * Src
     */
    src: string;
} & ApiPhilosophySharedTypeShape13 & ApiPhilosophySharedTypeShape52>;
export type SlideIndicator = {
    props: BadgeProps;
    /**
     * Type
     */
    type: 'Indicator';
};
export type SlideInputGroup = {
    props: InputGroupProps;
    /**
     * Type
     */
    type: 'InputGroup';
};
export type SlideInputGroupText = {
    props: RichTextProps;
    /**
     * Type
     */
    type: 'InputGroupText';
};
export type SlideLesson = {
    /**
     * Format
     */
    format: 'deliveryplus-slides-v3';
    /**
     * Slides
     */
    slides: Array<LessonSlide>;
};
export type SlideListGroup = {
    props: ListGroupProps;
    /**
     * Type
     */
    type: 'ListGroup';
};
export type SlideListGroupItem = {
    props: ListGroupItemProps;
    /**
     * Type
     */
    type: 'ListGroupItem';
};
export type SlideModal = {
    props: ModalProps;
    /**
     * Type
     */
    type: 'Modal';
};
export type SlideNarration = {
    /**
     * Enabled
     */
    enabled: boolean;
    /**
     * Voice
     */
    voice: string;
};
export type SlideNav = {
    props: NavigationProps;
    /**
     * Type
     */
    type: 'Nav';
};
export type SlideNavLink = {
    props: NavigationLinkProps;
    /**
     * Type
     */
    type: 'NavLink';
};
export type SlideNavbar = {
    props: NavbarProps;
    /**
     * Type
     */
    type: 'Navbar';
};
export type SlideNavbarBrand = {
    props: NavigationLinkProps;
    /**
     * Type
     */
    type: 'NavbarBrand';
};
export type SlideNavbarCollapse = {
    props: BootstrapProps;
    /**
     * Type
     */
    type: 'NavbarCollapse';
};
export type SlideNavbarToggle = {
    props: BootstrapProps;
    /**
     * Type
     */
    type: 'NavbarToggle';
};
export type SlideNavigateEvent = {
    /**
     * Atms
     */
    atMs: number;
    /**
     * Command
     */
    command: 'navigate';
    destination: SlideSimulatorDestination;
    /**
     * Id
     */
    id: string;
};
export type SlideOffcanvas = {
    props: OffcanvasProps;
    /**
     * Type
     */
    type: 'Offcanvas';
};
export type SlidePagination = {
    props: PaginationProps;
    /**
     * Type
     */
    type: 'Pagination';
};
export type SlidePaginationItem = {
    props: PaginationItemProps;
    /**
     * Type
     */
    type: 'PaginationItem';
};
export type SlideParagraph = {
    props: SlideTextProps;
    /**
     * Type
     */
    type: 'Paragraph';
};
export type SlidePlaceholder = {
    props: PlaceholderProps;
    /**
     * Type
     */
    type: 'Placeholder';
};
export type SlidePlaceholderButton = {
    props: PlaceholderButtonProps;
    /**
     * Type
     */
    type: 'PlaceholderButton';
};
export type SlidePopover = {
    props: PopoverProps;
    /**
     * Type
     */
    type: 'Popover';
};
export type SlidePracticeCheck = {
    props: PracticeCheckProps;
    /**
     * Type
     */
    type: 'PracticeCheck';
};
export type SlidePracticeInput = {
    props: PracticeInputProps;
    /**
     * Type
     */
    type: 'PracticeInput';
};
export type SlidePracticeRange = {
    props: PracticeRangeProps;
    /**
     * Type
     */
    type: 'PracticeRange';
};
export type SlidePracticeSelect = {
    props: PracticeSelectProps;
    /**
     * Type
     */
    type: 'PracticeSelect';
};
export type SlideProgress = {
    props: ProgressProps;
    /**
     * Type
     */
    type: 'Progress';
};
export type SlideProgressGroup = {
    props: BootstrapProps;
    /**
     * Type
     */
    type: 'ProgressGroup';
};
export type SlideRatio = {
    props: RatioProps;
    /**
     * Type
     */
    type: 'Ratio';
};
export type SlideReveal = {
    props: RevealProps;
    /**
     * Type
     */
    type: 'Reveal';
};
export type SlideRootContainer = {
    /**
     * Background
     */
    background?: 'primary' | 'secondary' | 'success' | 'info' | 'warning' | 'danger' | 'light' | 'dark' | 'body' | 'transparent' | undefined;
    /**
     * Fluid
     */
    fluid?: boolean | 'sm' | 'md' | 'lg' | 'xl' | 'xxl' | undefined;
    /**
     * Padding
     */
    padding?: number | undefined;
};
export type SlideRow = {
    props: SlideRowProps;
    /**
     * Type
     */
    type: 'Row';
};
export type SlideRowProps = ApiPhilosophySharedTypeObject0<{
    /**
     * Alignself
     */
    alignSelf?: 'auto' | 'start' | 'end' | 'center' | 'baseline' | 'stretch' | null | undefined;
    /**
     * Alignment
     */
    alignment: 'start' | 'center' | 'end' | 'stretch';
    /**
     * Arialabel
     */
    ariaLabel?: string | null | undefined;
} & ApiPhilosophySharedTypeShape12 & {
    /**
     * Colormode
     */
    colorMode?: 'light' | 'dark' | null | undefined;
    /**
     * Columns
     */
    columns?: number | null | undefined;
    /**
     * Columnslg
     */
    columnsLg?: number | null | undefined;
    /**
     * Columnsmd
     */
    columnsMd?: number | null | undefined;
    /**
     * Columnssm
     */
    columnsSm?: number | null | undefined;
    /**
     * Columnsxl
     */
    columnsXl?: number | null | undefined;
    /**
     * Columnsxxl
     */
    columnsXxl?: number | null | undefined;
    /**
     * Cssclasses
     */
    cssClasses?: string | null | undefined;
} & ApiPhilosophySharedTypeShape2 & ApiPhilosophySharedTypeShape16 & {
    /**
     * Gap
     */
    gap: number;
    /**
     * Gutterxlg
     */
    gutterXLg?: number | null | undefined;
    /**
     * Gutterxmd
     */
    gutterXMd?: number | null | undefined;
    /**
     * Gutterxsm
     */
    gutterXSm?: number | null | undefined;
    /**
     * Gutterxxl
     */
    gutterXXl?: number | null | undefined;
    /**
     * Gutterxxxl
     */
    gutterXXxl?: number | null | undefined;
    /**
     * Gutterylg
     */
    gutterYLg?: number | null | undefined;
    /**
     * Gutterymd
     */
    gutterYMd?: number | null | undefined;
    /**
     * Gutterysm
     */
    gutterYSm?: number | null | undefined;
    /**
     * Gutteryxl
     */
    gutterYXl?: number | null | undefined;
    /**
     * Gutteryxxl
     */
    gutterYXxl?: number | null | undefined;
    /**
     * Heightvalue
     */
    heightValue?: 'auto' | '25' | '50' | '75' | '100' | null | undefined;
    /**
     * Horizontalgap
     */
    horizontalGap?: number | null | undefined;
    /**
     * Id
     */
    id: string;
    /**
     * Justify
     */
    justify?: 'start' | 'center' | 'end' | 'between' | 'around' | 'evenly' | null | undefined;
} & ApiPhilosophySharedTypeShape0 & ApiPhilosophySharedTypeShape19 & ApiPhilosophySharedTypeShape13 & {
    /**
     * Verticalalign
     */
    verticalAlign?: 'baseline' | 'top' | 'middle' | 'bottom' | null | undefined;
    /**
     * Verticalgap
     */
    verticalGap?: number | null | undefined;
    /**
     * Widthvalue
     */
    widthValue?: 'auto' | '25' | '50' | '75' | '100' | null | undefined;
    /**
     * Wrap
     */
    wrap?: boolean | null | undefined;
}>;
export type SlideSimulatorDestination = {
    /**
     * App
     */
    app: 'home' | 'phone' | 'messages' | 'email' | 'internet';
    /**
     * Screen
     */
    screen: string;
    /**
     * Target
     */
    target?: SlideSimulatorDestinationTarget | undefined;
};
export type SlideSimulatorDestinationTarget = ({
    kind: 'call' | 'contact' | 'conversation' | 'email' | 'photo' | 'vault-entry';
} & SlideSimulatorRecordTarget) | ({
    kind: 'vault-folder';
} & SlideSimulatorVaultFolderTarget);
export type SlideSimulatorLayoutInput = {
    /**
     * Position
     */
    position: 'left' | 'right';
    /**
     * Size
     */
    size: 'small' | 'medium' | 'large';
    snapshot?: SlideSimulatorSnapshotInput | null | undefined;
    /**
     * Visible
     */
    visible: boolean;
};
export type SlideSimulatorLayoutOutput = {
    /**
     * Position
     */
    position: 'left' | 'right';
    /**
     * Size
     */
    size: 'small' | 'medium' | 'large';
    snapshot?: SlideSimulatorSnapshotOutput | null | undefined;
    /**
     * Visible
     */
    visible: boolean;
};
export type SlideSimulatorRecordTarget = {
    /**
     * Id
     */
    id: string;
    /**
     * Kind
     */
    kind: 'conversation' | 'email' | 'contact' | 'call' | 'photo' | 'vault-entry';
};
export type SlideSimulatorSnapshotInput = {
    simulator: JsonObjectInput;
    simulator_content?: JsonObjectInput | null | undefined;
    simulator_source?: LessonSimulatorSource | null | undefined;
};
export type SlideSimulatorSnapshotOutput = {
    simulator: JsonObjectOutput;
    simulator_content?: JsonObjectOutput | null | undefined;
    simulator_source?: LessonSimulatorSource | null | undefined;
};
export type SlideSimulatorVaultFolderTarget = {
    /**
     * Folder
     */
    folder: string | null;
    /**
     * Kind
     */
    kind: 'vault-folder';
};
export type SlideSpinner = {
    props: SpinnerProps;
    /**
     * Type
     */
    type: 'Spinner';
};
export type SlideStack = {
    props: StackProps;
    /**
     * Type
     */
    type: 'Stack';
};
export type SlideTab = {
    props: TabProps;
    /**
     * Type
     */
    type: 'Tab';
};
export type SlideTabContainer = {
    props: TabContainerProps;
    /**
     * Type
     */
    type: 'TabContainer';
};
export type SlideTabContent = {
    props: BootstrapProps;
    /**
     * Type
     */
    type: 'TabContent';
};
export type SlideTabPane = {
    props: TabPaneProps;
    /**
     * Type
     */
    type: 'TabPane';
};
export type SlideTable = {
    props: TableProps;
    /**
     * Type
     */
    type: 'Table';
};
export type SlideTableBody = {
    props: BootstrapProps;
    /**
     * Type
     */
    type: 'TableBody';
};
export type SlideTableCaption = {
    props: BootstrapProps;
    /**
     * Type
     */
    type: 'TableCaption';
};
export type SlideTableCell = {
    props: TableCellProps;
    /**
     * Type
     */
    type: 'TableCell';
};
export type SlideTableFoot = {
    props: BootstrapProps;
    /**
     * Type
     */
    type: 'TableFoot';
};
export type SlideTableHead = {
    props: BootstrapProps;
    /**
     * Type
     */
    type: 'TableHead';
};
export type SlideTableHeader = {
    props: TableHeaderProps;
    /**
     * Type
     */
    type: 'TableHeader';
};
export type SlideTableRow = {
    props: BootstrapProps;
    /**
     * Type
     */
    type: 'TableRow';
};
export type SlideTabs = {
    props: TabsProps;
    /**
     * Type
     */
    type: 'Tabs';
};
export type SlideText = {
    props: SemanticTextProps;
    /**
     * Type
     */
    type: 'Text';
};
export type SlideTextProps = ApiPhilosophySharedTypeObject0<ApiPhilosophySharedTypeShape10 & ApiPhilosophySharedTypeShape2 & ApiPhilosophySharedTypeShape14 & {
    /**
     * Id
     */
    id: string;
} & ApiPhilosophySharedTypeShape0 & ApiPhilosophySharedTypeShape19 & {
    /**
     * Text
     */
    text: string;
} & ApiPhilosophySharedTypeShape13 & {
    /**
     * Verticalalign
     */
    verticalAlign?: 'baseline' | 'top' | 'middle' | 'bottom' | null | undefined;
    /**
     * Widthvalue
     */
    widthValue?: 'auto' | '25' | '50' | '75' | '100' | null | undefined;
}>;
export type SlideTimelineEvent = ({
    command: 'navigate';
} & SlideNavigateEvent) | ({
    command: 'cursor';
} & SlideCursorEvent);
export type SlideToast = {
    props: ToastProps;
    /**
     * Type
     */
    type: 'Toast';
};
export type SlideTooltip = {
    props: TooltipProps;
    /**
     * Type
     */
    type: 'Tooltip';
};
export type SlideVideo = {
    props: VideoProps;
    /**
     * Type
     */
    type: 'Video';
};
export type SpinnerProps = ApiPhilosophySharedTypeObject0<{
    /**
     * Alignself
     */
    alignSelf?: 'auto' | 'start' | 'end' | 'center' | 'baseline' | 'stretch' | null | undefined;
    /**
     * Alignment
     */
    alignment?: 'start' | 'center' | 'end' | null | undefined;
    /**
     * Animation
     */
    animation?: 'border' | 'grow' | undefined;
    /**
     * Arialabel
     */
    ariaLabel?: string | null | undefined;
} & ApiPhilosophySharedTypeShape12 & {
    /**
     * Colormode
     */
    colorMode?: 'light' | 'dark' | null | undefined;
    /**
     * Cssclasses
     */
    cssClasses?: string | null | undefined;
} & ApiPhilosophySharedTypeShape2 & ApiPhilosophySharedTypeShape14 & {
    /**
     * Id
     */
    id: string;
    /**
     * Label
     */
    label?: string | undefined;
} & ApiPhilosophySharedTypeShape0 & {
    /**
     * Rounded
     */
    rounded?: '0' | '1' | '2' | '3' | '4' | '5' | 'circle' | 'pill' | null | undefined;
    /**
     * Shadow
     */
    shadow?: 'none' | 'sm' | 'normal' | 'lg' | null | undefined;
    /**
     * Size
     */
    size?: 'sm' | null | undefined;
    /**
     * Spacing
     */
    spacing?: 'compact' | 'normal' | 'relaxed' | null | undefined;
} & ApiPhilosophySharedTypeShape13 & ApiPhilosophySharedTypeShape20>;
export type StackProps = ApiPhilosophySharedTypeObject0<{
    /**
     * Align
     */
    align?: 'start' | 'center' | 'end' | 'stretch' | undefined;
} & ApiPhilosophySharedTypeShape10 & ApiPhilosophySharedTypeShape54 & {
    /**
     * Directionlg
     */
    directionLg?: 'horizontal' | 'vertical' | null | undefined;
    /**
     * Directionmd
     */
    directionMd?: 'horizontal' | 'vertical' | null | undefined;
    /**
     * Directionsm
     */
    directionSm?: 'horizontal' | 'vertical' | null | undefined;
    /**
     * Directionxl
     */
    directionXl?: 'horizontal' | 'vertical' | null | undefined;
    /**
     * Directionxxl
     */
    directionXxl?: 'horizontal' | 'vertical' | null | undefined;
} & ApiPhilosophySharedTypeShape2 & ApiPhilosophySharedTypeShape16 & {
    /**
     * Gap
     */
    gap?: number | undefined;
    /**
     * Gaplg
     */
    gapLg?: number | null | undefined;
    /**
     * Gapmd
     */
    gapMd?: number | null | undefined;
    /**
     * Gapsm
     */
    gapSm?: number | null | undefined;
    /**
     * Gapxl
     */
    gapXl?: number | null | undefined;
    /**
     * Gapxxl
     */
    gapXxl?: number | null | undefined;
    /**
     * Heightvalue
     */
    heightValue?: 'auto' | '25' | '50' | '75' | '100' | null | undefined;
    /**
     * Id
     */
    id: string;
    /**
     * Justify
     */
    justify?: 'start' | 'center' | 'end' | 'between' | 'around' | 'evenly' | undefined;
} & ApiPhilosophySharedTypeShape0 & ApiPhilosophySharedTypeShape19 & ApiPhilosophySharedTypeShape13 & {
    /**
     * Verticalalign
     */
    verticalAlign?: 'baseline' | 'top' | 'middle' | 'bottom' | null | undefined;
    /**
     * Widthvalue
     */
    widthValue?: 'auto' | '25' | '50' | '75' | '100' | null | undefined;
    /**
     * Wrap
     */
    wrap?: boolean | undefined;
}>;
export type StaffContentEntry = {
    /**
     * Category
     */
    category: string;
    /**
     * Kind
     */
    kind: 'scenario' | 'lesson' | 'course' | 'template';
    /**
     * Record Id
     */
    record_id: string;
    /**
     * Record Type
     */
    record_type: 'draft' | 'release';
    /**
     * Status
     */
    status: 'Draft' | 'Publication pending' | 'Withdrawal pending' | 'Publication recorded' | 'Published' | 'Withdrawn';
    /**
     * Title
     */
    title: string;
    updated_at: string;
    /**
     * Version
     */
    version: number | null;
};
export type StaffContentPage = ApiPhilosophySharedTypeObject0<{
    /**
     * Items
     */
    items: Array<StaffContentEntry>;
} & ApiPhilosophySharedTypeShape24>;
export type StaffCourseCollection = ApiPhilosophySharedTypeObject0<{
    /**
     * Items
     */
    items: Array<StaffCourseEntry>;
} & ApiPhilosophySharedTypeShape34 & {
    relation_status?: RelationStatusSummary | null | undefined;
    /**
     * Total
     */
    total: number;
}>;
export type StaffCourseDependency = {
    /**
     * Categories
     */
    categories?: Array<string> | undefined;
    content: StaffCourseReference;
    /**
     * Name
     */
    name: string;
    published_at: string;
    /**
     * Step Type
     */
    step_type: 'lesson' | 'baseline_test' | 'practice_scenario' | 'final_test' | 'baseline_sim' | 'post_sim';
    withdrawn_at: string | null;
};
export type StaffCourseDraft = ApiPhilosophySharedTypeObject0<ApiPhilosophySharedTypeShape39 & {
    /**
     * Description
     */
    description?: string | undefined;
    final_scenario?: StaffCourseStep | null | undefined;
    /**
     * Kind
     */
    kind: 'course';
    /**
     * Name
     */
    name: string;
    /**
     * Source Release Id
     */
    source_release_id: string | null;
    /**
     * Steps
     */
    steps: Array<StaffCourseStep>;
    /**
     * Version
     */
    version: string;
}>;
export type StaffCourseEntry = ApiPhilosophySharedTypeObject0<{
    /**
     * Categories
     */
    categories?: Array<string> | undefined;
    /**
     * Category
     */
    category?: string | undefined;
    companies_relation_status?: RelationStatus | null | undefined;
    /**
     * Course Id
     */
    course_id: string;
} & ApiPhilosophySharedTypeShape58 & {
    lessons_relation_status?: RelationStatus | null | undefined;
} & ApiPhilosophySharedTypeShape27 & {
    /**
     * Step Count
     */
    step_count: number;
    /**
     * Version
     */
    version: number;
    withdrawn_at: string | null;
}>;
export type StaffCoursePreview = ApiPhilosophySharedTypeObject0<ApiPhilosophySharedTypeShape39 & ApiPhilosophySharedTypeShape58 & {
    final_scenario?: StaffCourseStep | null | undefined;
} & ApiPhilosophySharedTypeShape27 & {
    /**
     * Steps
     */
    steps: Array<StaffCourseStep>;
    /**
     * Version
     */
    version: number;
    withdrawn_at: string | null;
}>;
export type StaffCoursePublish = ApiPhilosophySharedTypeObject0<ApiPhilosophySharedTypeShape39 & {
    /**
     * Description
     */
    description?: string | undefined;
    final_scenario?: StaffCourseStep | null | undefined;
} & ApiPhilosophySharedTypeShape27 & {
    /**
     * Steps
     */
    steps: Array<StaffCourseStep>;
    /**
     * Version
     */
    version: number;
}>;
export type StaffCoursePublishCommand = {
    body: StaffCoursePublish;
    /**
     * Kind
     */
    kind: 'course_publish';
};
export type StaffCourseReceipt = ApiPhilosophySharedTypeObject0<{
    /**
     * Action
     */
    action: 'publish' | 'withdraw';
    actor_id: string;
    /**
     * Course Id
     */
    course_id: string;
} & ApiPhilosophySharedTypeShape40 & {
    /**
     * Version
     */
    version: number;
}>;
export type StaffCourseReference = {
    /**
     * Content Id
     */
    content_id: string;
    /**
     * Digest
     */
    digest: string;
    /**
     * Release Id
     */
    release_id: string;
    /**
     * Version
     */
    version: number;
};
export type StaffCourseStep = {
    /**
     * Completion Mode
     */
    completion_mode: string;
    content: StaffCourseReference;
    /**
     * Description
     */
    description: string;
    /**
     * Name
     */
    name: string;
    /**
     * Order
     */
    order: number;
    /**
     * Required
     */
    required: boolean;
    /**
     * Step Id
     */
    step_id: string;
    /**
     * Step Type
     */
    step_type: 'lesson' | 'baseline_test' | 'practice_scenario' | 'final_test' | 'baseline_sim' | 'post_sim';
};
export type StaffCourseWithdrawCommand = {
    body: EmptyContentRequest;
    /**
     * Kind
     */
    kind: 'course_withdraw';
    /**
     * Release Id
     */
    release_id: string;
};
export type StaffDraftFreeze = {
    /**
     * Command
     */
    command: ({
        kind: 'lesson_publish';
    } & StaffLessonPublishCommandInput) | ({
        kind: 'course_publish';
    } & StaffCoursePublishCommand) | ({
        kind: 'lesson_withdraw';
    } & StaffLessonWithdrawCommand) | ({
        kind: 'course_withdraw';
    } & StaffCourseWithdrawCommand) | ({
        kind: 'template_publish';
    } & StaffSimulatorPublishCommandInput) | ({
        kind: 'template_withdraw';
    } & StaffSimulatorWithdrawCommand) | ({
        kind: 'scenario_publish';
    } & StaffScenarioPublishCommandInput) | ({
        kind: 'scenario_withdraw';
    } & StaffScenarioWithdrawCommand);
};
export type StaffDraftRecord = {
    actor_id: string;
    /**
     * Command
     */
    command: ({
        kind: 'lesson_publish';
    } & StaffLessonPublishCommandOutput) | ({
        kind: 'course_publish';
    } & StaffCoursePublishCommand) | ({
        kind: 'lesson_withdraw';
    } & StaffLessonWithdrawCommand) | ({
        kind: 'course_withdraw';
    } & StaffCourseWithdrawCommand) | ({
        kind: 'template_publish';
    } & StaffSimulatorPublishCommandOutput) | ({
        kind: 'template_withdraw';
    } & StaffSimulatorWithdrawCommand) | ({
        kind: 'scenario_publish';
    } & StaffScenarioPublishCommandOutput) | ({
        kind: 'scenario_withdraw';
    } & StaffScenarioWithdrawCommand) | null;
    created_at: string;
    /**
     * Document
     */
    document: ({
        kind: 'lesson';
    } & StaffLessonDraftOutput) | ({
        kind: 'course';
    } & StaffCourseDraft) | ({
        kind: 'template';
    } & StaffSimulatorDraft) | ({
        kind: 'scenario';
    } & StaffScenarioDraft);
    /**
     * Draft Id
     */
    draft_id: string;
    /**
     * Receipt
     */
    receipt: StaffLessonPublicationReceipt | StaffCourseReceipt | StaffSimulatorReceipt | StaffScenarioReceipt | null;
    /**
     * State
     */
    state: 'editing' | 'pending' | 'resolved';
    updated_at: string;
};
export type StaffDraftSave = {
    /**
     * Document
     */
    document: ({
        kind: 'lesson';
    } & StaffLessonDraftInput) | ({
        kind: 'course';
    } & StaffCourseDraft) | ({
        kind: 'template';
    } & StaffSimulatorDraft) | ({
        kind: 'scenario';
    } & StaffScenarioDraft);
};
export type StaffLessonDraftInput = ApiPhilosophySharedTypeObject0<ApiPhilosophySharedTypeShape47 & ApiPhilosophySharedTypeShape31>;
export type StaffLessonDraftOutput = ApiPhilosophySharedTypeObject0<ApiPhilosophySharedTypeShape46 & ApiPhilosophySharedTypeShape31>;
export type StaffLessonPreview = ApiPhilosophySharedTypeObject0<ApiPhilosophySharedTypeShape46 & ApiPhilosophySharedTypeShape36 & {
    /**
     * Digest
     */
    digest: string;
} & ApiPhilosophySharedTypeShape23 & {
    /**
     * Version
     */
    version: number;
    withdrawn_at: string | null;
}>;
export type StaffLessonPublicationEntry = {
    /**
     * Categories
     */
    categories?: Array<string> | undefined;
    /**
     * Category
     */
    category?: string | undefined;
    courses_relation_status?: RelationStatus | null | undefined;
    /**
     * Digest
     */
    digest: string;
    /**
     * Estimated Minutes
     */
    estimated_minutes: number | null;
    /**
     * Key
     */
    key: string;
    /**
     * Lesson Id
     */
    lesson_id: string;
    published_at: string;
    /**
     * Release Id
     */
    release_id: string;
    scenarios_relation_status?: RelationStatus | null | undefined;
    /**
     * Title
     */
    title: string;
    /**
     * Version
     */
    version: number;
    withdrawn_at: string | null;
};
export type StaffLessonPublicationReceipt = ApiPhilosophySharedTypeObject0<ApiPhilosophySharedTypeShape44 & {
    /**
     * Lesson Id
     */
    lesson_id: string;
    /**
     * Operation Id
     */
    operation_id: string;
    /**
     * Release Id
     */
    release_id: string;
    /**
     * Version
     */
    version: number;
}>;
export type StaffLessonPublish = ApiPhilosophySharedTypeObject0<ApiPhilosophySharedTypeShape47 & ApiPhilosophySharedTypeShape36 & ApiPhilosophySharedTypeShape23 & {
    /**
     * Version
     */
    version: number;
}>;
export type StaffLessonPublishCommandInput = {
    body: StaffLessonPublishWithTopicsInput;
    /**
     * Kind
     */
    kind: 'lesson_publish';
};
export type StaffLessonPublishCommandOutput = {
    body: StaffLessonPublishWithTopicsOutput;
    /**
     * Kind
     */
    kind: 'lesson_publish';
};
export type StaffLessonPublishWithTopicsInput = ApiPhilosophySharedTypeObject0<ApiPhilosophySharedTypeShape47 & ApiPhilosophySharedTypeShape36 & ApiPhilosophySharedTypeShape23 & {
    /**
     * Topics
     */
    topics: Array<LessonTopicSnapshotWire>;
    /**
     * Version
     */
    version: number;
}>;
export type StaffLessonPublishWithTopicsOutput = ApiPhilosophySharedTypeObject0<ApiPhilosophySharedTypeShape46 & ApiPhilosophySharedTypeShape36 & ApiPhilosophySharedTypeShape23 & {
    /**
     * Topics
     */
    topics: Array<LessonTopicSnapshotWire>;
    /**
     * Version
     */
    version: number;
}>;
export type StaffLessonTopics = {
    /**
     * Digest
     */
    digest: string;
    /**
     * Lesson Id
     */
    lesson_id: string;
    /**
     * Release Id
     */
    release_id: string;
    /**
     * Topics
     */
    topics: Array<LessonTopicSnapshotWire>;
    /**
     * Version
     */
    version: number;
};
export type StaffLessonWithdrawCommand = {
    body: EmptyContentRequest;
    /**
     * Kind
     */
    kind: 'lesson_withdraw';
    /**
     * Release Id
     */
    release_id: string;
};
export type StaffScenarioDraft = ApiPhilosophySharedTypeObject0<ApiPhilosophySharedTypeShape29 & {
    /**
     * Difficulty
     */
    difficulty: string;
    /**
     * Kind
     */
    kind: 'scenario';
    /**
     * Scenario Id
     */
    scenario_id: string;
    /**
     * Slug
     */
    slug: string;
    /**
     * Source Release Id
     */
    source_release_id: string | null;
    /**
     * Title
     */
    title: string;
    /**
     * Tree Spec Json Text
     */
    tree_spec_json_text: string;
    /**
     * Version
     */
    version: string;
}>;
export type StaffScenarioPreview = ApiPhilosophySharedTypeObject0<ApiPhilosophySharedTypeShape29 & ApiPhilosophySharedTypeShape66 & ApiPhilosophySharedTypeShape30 & {
    tree_spec: JsonObjectOutput;
    /**
     * Version
     */
    version: number;
    withdrawn_at: string | null;
}>;
export type StaffScenarioPublishInput = ApiPhilosophySharedTypeObject0<ApiPhilosophySharedTypeShape29 & {
    /**
     * Difficulty
     */
    difficulty: number;
} & ApiPhilosophySharedTypeShape30 & {
    /**
     * Raw frozen TreeSpec. Native omitted node type means prompt; editor adapters may materialize that default without rewriting this field. New node and choice identities must fit the native 80-Unicode-character execution limit.
     */
    tree_spec: JsonObjectInput;
    /**
     * Version
     */
    version: number;
}>;
export type StaffScenarioPublishOutput = ApiPhilosophySharedTypeObject0<ApiPhilosophySharedTypeShape29 & {
    /**
     * Difficulty
     */
    difficulty: number;
} & ApiPhilosophySharedTypeShape30 & {
    /**
     * Raw frozen TreeSpec. Native omitted node type means prompt; editor adapters may materialize that default without rewriting this field. New node and choice identities must fit the native 80-Unicode-character execution limit.
     */
    tree_spec: JsonObjectOutput;
    /**
     * Version
     */
    version: number;
}>;
export type StaffScenarioPublishCommandInput = {
    body: StaffScenarioPublishInput;
    /**
     * Kind
     */
    kind: 'scenario_publish';
};
export type StaffScenarioPublishCommandOutput = {
    body: StaffScenarioPublishOutput;
    /**
     * Kind
     */
    kind: 'scenario_publish';
};
export type StaffScenarioReceipt = ApiPhilosophySharedTypeObject0<{
    /**
     * Action
     */
    action: 'publish' | 'withdraw';
    actor_id: string;
} & ApiPhilosophySharedTypeShape40 & {
    /**
     * Scenario Id
     */
    scenario_id: string;
    /**
     * Version
     */
    version: number;
}>;
export type StaffScenarioWithdrawCommand = {
    body: EmptyContentRequest;
    /**
     * Kind
     */
    kind: 'scenario_withdraw';
    /**
     * Release Id
     */
    release_id: string;
};
export type StaffSimulatorBrowserInput = {
    /**
     * Domain Display
     */
    domain_display: string;
    /**
     * Form Fields
     */
    form_fields: Array<JsonObjectInput>;
    /**
     * Logo Url
     */
    logo_url: string;
    /**
     * Page Layout
     */
    page_layout: string;
};
export type StaffSimulatorBrowserOutput = {
    /**
     * Domain Display
     */
    domain_display: string;
    /**
     * Form Fields
     */
    form_fields: Array<JsonObjectOutput>;
    /**
     * Logo Url
     */
    logo_url: string;
    /**
     * Page Layout
     */
    page_layout: string;
};
export type StaffSimulatorConfiguration = {
    /**
     * Device Contract
     */
    device_contract: string;
    /**
     * Schema Version
     */
    schema_version: 1;
};
export type StaffSimulatorDraft = {
    /**
     * Content Json Text
     */
    content_json_text: string;
    /**
     * Kind
     */
    kind: 'template';
    /**
     * Name
     */
    name: string;
    /**
     * Source Release Id
     */
    source_release_id: string | null;
    /**
     * Template Id
     */
    template_id: string;
};
export type StaffSimulatorPreview = ApiPhilosophySharedTypeObject0<ApiPhilosophySharedTypeShape37 & {
    /**
     * Digest
     */
    digest: string;
} & ApiPhilosophySharedTypeShape59 & ApiPhilosophySharedTypeShape26 & {
    /**
     * Variants
     */
    variants: Array<StaffSimulatorVariantOutput>;
    /**
     * Version
     */
    version: number;
    withdrawn_at: string | null;
}>;
export type StaffSimulatorPublishInput = ApiPhilosophySharedTypeObject0<{
    /**
     * Attachment Behavior
     */
    attachment_behavior: string;
    /**
     * Attachment Name
     */
    attachment_name: string;
    /**
     * Attachment Type
     */
    attachment_type: string;
    browser: StaffSimulatorBrowserInput | null;
    /**
     * Channel
     */
    channel: 'email' | 'sms' | 'phone' | 'browser';
    content_json: JsonObjectInput;
    /**
     * Description
     */
    description: string;
    /**
     * Device Contract
     */
    device_contract: string;
    /**
     * Group Members
     */
    group_members: Array<StaffSimulatorReference>;
    key: string;
    /**
     * Messages
     */
    messages: Array<JsonObjectInput>;
} & ApiPhilosophySharedTypeShape26 & {
    /**
     * Variants
     */
    variants: Array<StaffSimulatorVariantInput>;
    /**
     * Version
     */
    version: number;
}>;
export type StaffSimulatorPublishOutput = ApiPhilosophySharedTypeObject0<ApiPhilosophySharedTypeShape37 & ApiPhilosophySharedTypeShape59 & ApiPhilosophySharedTypeShape26 & {
    /**
     * Variants
     */
    variants: Array<StaffSimulatorVariantOutput>;
    /**
     * Version
     */
    version: number;
}>;
export type StaffSimulatorPublishCommandInput = {
    body: StaffSimulatorPublishInput;
    /**
     * Kind
     */
    kind: 'template_publish';
};
export type StaffSimulatorPublishCommandOutput = {
    body: StaffSimulatorPublishOutput;
    /**
     * Kind
     */
    kind: 'template_publish';
};
export type StaffSimulatorReceipt = ApiPhilosophySharedTypeObject0<ApiPhilosophySharedTypeShape44 & {
    /**
     * Operation Id
     */
    operation_id: string;
} & ApiPhilosophySharedTypeShape38>;
export type StaffSimulatorReference = ApiPhilosophySharedTypeObject0<{
    /**
     * Digest
     */
    digest: string;
} & ApiPhilosophySharedTypeShape38>;
export type StaffSimulatorVariantInput = ApiPhilosophySharedTypeObject0<{
    content_json: JsonObjectInput;
} & ApiPhilosophySharedTypeShape57>;
export type StaffSimulatorVariantOutput = ApiPhilosophySharedTypeObject0<{
    content_json: JsonObjectOutput;
} & ApiPhilosophySharedTypeShape57>;
export type StaffSimulatorWithdrawCommand = {
    body: EmptyContentRequest;
    /**
     * Kind
     */
    kind: 'template_withdraw';
    /**
     * Release Id
     */
    release_id: string;
};
export type StaffTopicDraft = {
    /**
     * Description
     */
    description: string;
    /**
     * Editor Id
     */
    editor_id: string;
    /**
     * Identity
     */
    identity: string;
    /**
     * Key
     */
    key: string;
    /**
     * Name
     */
    name: string;
};
export type TabContainerProps = ApiPhilosophySharedTypeObject0<ApiPhilosophySharedTypeShape10 & ApiPhilosophySharedTypeShape32 & ApiPhilosophySharedTypeShape2 & ApiPhilosophySharedTypeShape14 & {
    /**
     * Id
     */
    id: string;
} & ApiPhilosophySharedTypeShape0 & ApiPhilosophySharedTypeShape19 & ApiPhilosophySharedTypeShape13 & {
    /**
     * Verticalalign
     */
    verticalAlign?: 'baseline' | 'top' | 'middle' | 'bottom' | null | undefined;
    /**
     * Widthvalue
     */
    widthValue?: 'auto' | '25' | '50' | '75' | '100' | null | undefined;
}>;
export type TabPaneProps = ApiPhilosophySharedTypeObject0<ApiPhilosophySharedTypeShape10 & {
    /**
     * Colormode
     */
    colorMode?: 'light' | 'dark' | null | undefined;
    /**
     * Cssclasses
     */
    cssClasses?: string | null | undefined;
} & ApiPhilosophySharedTypeShape2 & {
    /**
     * Eventkey
     */
    eventKey: string;
} & ApiPhilosophySharedTypeShape14 & {
    /**
     * Id
     */
    id: string;
} & ApiPhilosophySharedTypeShape0 & ApiPhilosophySharedTypeShape19 & ApiPhilosophySharedTypeShape13 & {
    /**
     * Verticalalign
     */
    verticalAlign?: 'baseline' | 'top' | 'middle' | 'bottom' | null | undefined;
    /**
     * Widthvalue
     */
    widthValue?: 'auto' | '25' | '50' | '75' | '100' | null | undefined;
}>;
export type TabProps = ApiPhilosophySharedTypeObject0<ApiPhilosophySharedTypeShape10 & ApiPhilosophySharedTypeShape25 & ApiPhilosophySharedTypeShape2 & {
    /**
     * Eventkey
     */
    eventKey: string;
} & ApiPhilosophySharedTypeShape14 & {
    /**
     * Id
     */
    id: string;
} & ApiPhilosophySharedTypeShape0 & ApiPhilosophySharedTypeShape19 & ApiPhilosophySharedTypeShape13 & ApiPhilosophySharedTypeShape22>;
export type TableCellProps = ApiPhilosophySharedTypeObject0<ApiPhilosophySharedTypeShape10 & ApiPhilosophySharedTypeShape60 & ApiPhilosophySharedTypeShape2 & ApiPhilosophySharedTypeShape14 & {
    /**
     * Id
     */
    id: string;
} & ApiPhilosophySharedTypeShape0 & {
    /**
     * Rounded
     */
    rounded?: '0' | '1' | '2' | '3' | '4' | '5' | 'circle' | 'pill' | null | undefined;
    /**
     * Rowspan
     */
    rowSpan?: number | undefined;
    /**
     * Shadow
     */
    shadow?: 'none' | 'sm' | 'normal' | 'lg' | null | undefined;
    /**
     * Spacing
     */
    spacing?: 'compact' | 'normal' | 'relaxed' | null | undefined;
} & ApiPhilosophySharedTypeShape13 & {
    /**
     * Verticalalign
     */
    verticalAlign?: 'baseline' | 'top' | 'middle' | 'bottom' | null | undefined;
    /**
     * Widthvalue
     */
    widthValue?: 'auto' | '25' | '50' | '75' | '100' | null | undefined;
}>;
export type TableHeaderProps = ApiPhilosophySharedTypeObject0<ApiPhilosophySharedTypeShape10 & ApiPhilosophySharedTypeShape60 & ApiPhilosophySharedTypeShape2 & ApiPhilosophySharedTypeShape14 & {
    /**
     * Id
     */
    id: string;
} & ApiPhilosophySharedTypeShape0 & {
    /**
     * Rounded
     */
    rounded?: '0' | '1' | '2' | '3' | '4' | '5' | 'circle' | 'pill' | null | undefined;
    /**
     * Rowspan
     */
    rowSpan?: number | undefined;
    /**
     * Scope
     */
    scope?: 'col' | 'row' | 'colgroup' | 'rowgroup' | undefined;
    /**
     * Shadow
     */
    shadow?: 'none' | 'sm' | 'normal' | 'lg' | null | undefined;
    /**
     * Spacing
     */
    spacing?: 'compact' | 'normal' | 'relaxed' | null | undefined;
} & ApiPhilosophySharedTypeShape13 & {
    /**
     * Verticalalign
     */
    verticalAlign?: 'baseline' | 'top' | 'middle' | 'bottom' | null | undefined;
    /**
     * Widthvalue
     */
    widthValue?: 'auto' | '25' | '50' | '75' | '100' | null | undefined;
}>;
export type TableProps = ApiPhilosophySharedTypeObject0<ApiPhilosophySharedTypeShape10 & {
    /**
     * Bordered
     */
    bordered?: boolean | undefined;
    /**
     * Borderless
     */
    borderless?: boolean | null | undefined;
    /**
     * Captiontop
     */
    captionTop?: boolean | null | undefined;
    /**
     * Colormode
     */
    colorMode?: 'light' | 'dark' | null | undefined;
    /**
     * Compact
     */
    compact?: boolean | null | undefined;
    /**
     * Cssclasses
     */
    cssClasses?: string | null | undefined;
} & ApiPhilosophySharedTypeShape2 & ApiPhilosophySharedTypeShape14 & {
    /**
     * Hover
     */
    hover?: boolean | undefined;
    /**
     * Id
     */
    id: string;
} & ApiPhilosophySharedTypeShape0 & {
    /**
     * Responsive
     */
    responsive?: boolean | undefined;
    /**
     * Responsivebreakpoint
     */
    responsiveBreakpoint?: 'sm' | 'md' | 'lg' | 'xl' | 'xxl' | null | undefined;
} & ApiPhilosophySharedTypeShape19 & {
    /**
     * Striped
     */
    striped?: boolean | undefined;
    /**
     * Stripedcolumns
     */
    stripedColumns?: boolean | null | undefined;
} & ApiPhilosophySharedTypeShape13 & ApiPhilosophySharedTypeShape43>;
export type TabsProps = ApiPhilosophySharedTypeObject0<ApiPhilosophySharedTypeShape10 & ApiPhilosophySharedTypeShape32 & ApiPhilosophySharedTypeShape2 & {
    /**
     * Fill
     */
    fill?: boolean | undefined;
} & ApiPhilosophySharedTypeShape14 & {
    /**
     * Id
     */
    id: string;
    /**
     * Justify
     */
    justify?: boolean | undefined;
} & ApiPhilosophySharedTypeShape0 & ApiPhilosophySharedTypeShape19 & ApiPhilosophySharedTypeShape13 & {
    /**
     * Variant
     */
    variant?: 'tabs' | 'pills' | 'underline' | undefined;
    /**
     * Verticalalign
     */
    verticalAlign?: 'baseline' | 'top' | 'middle' | 'bottom' | null | undefined;
    /**
     * Widthvalue
     */
    widthValue?: 'auto' | '25' | '50' | '75' | '100' | null | undefined;
}>;
export type ToastProps = ApiPhilosophySharedTypeObject0<ApiPhilosophySharedTypeShape18 & {
    /**
     * Autohide
     */
    autohide?: boolean | undefined;
} & ApiPhilosophySharedTypeShape12 & ApiPhilosophySharedTypeShape33 & {
    /**
     * Delay
     */
    delay?: number | undefined;
} & ApiPhilosophySharedTypeShape2 & ApiPhilosophySharedTypeShape14 & {
    /**
     * Id
     */
    id: string;
} & ApiPhilosophySharedTypeShape0 & ApiPhilosophySharedTypeShape19 & {
    /**
     * Subtitle
     */
    subtitle?: string | null | undefined;
} & ApiPhilosophySharedTypeShape13 & ApiPhilosophySharedTypeShape22>;
export type TooltipProps = ApiPhilosophySharedTypeObject0<ApiPhilosophySharedTypeShape10 & {
    /**
     * Colormode
     */
    colorMode?: 'light' | 'dark' | null | undefined;
    /**
     * Cssclasses
     */
    cssClasses?: string | null | undefined;
} & ApiPhilosophySharedTypeShape2 & ApiPhilosophySharedTypeShape14 & {
    /**
     * Id
     */
    id: string;
} & ApiPhilosophySharedTypeShape0 & {
    /**
     * Placement
     */
    placement?: 'top' | 'bottom' | 'start' | 'end' | undefined;
} & ApiPhilosophySharedTypeShape19 & {
    /**
     * Text
     */
    text?: string | undefined;
} & ApiPhilosophySharedTypeShape13 & ApiPhilosophySharedTypeShape51>;
export type VideoProps = ApiPhilosophySharedTypeObject0<ApiPhilosophySharedTypeShape18 & {
    /**
     * Autoplay
     */
    autoPlay?: boolean | undefined;
} & ApiPhilosophySharedTypeShape12 & ApiPhilosophySharedTypeShape42 & ApiPhilosophySharedTypeShape2 & ApiPhilosophySharedTypeShape14 & ApiPhilosophySharedTypeShape64 & ApiPhilosophySharedTypeShape6 & {
    /**
     * Muted
     */
    muted?: boolean | undefined;
} & ApiPhilosophySharedTypeShape1 & {
    /**
     * Poster
     */
    poster?: string | undefined;
} & ApiPhilosophySharedTypeShape19 & {
    /**
     * Src
     */
    src?: string | undefined;
} & ApiPhilosophySharedTypeShape13 & {
    /**
     * Verticalalign
     */
    verticalAlign?: 'baseline' | 'top' | 'middle' | 'bottom' | null | undefined;
    /**
     * Widthvalue
     */
    widthValue?: 'auto' | '25' | '50' | '75' | '100' | null | undefined;
}>;
