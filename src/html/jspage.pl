#!/usr/bin/perl

use strict;
use warnings;

my $jspath = "";
my $docbase = "../doc/";
my $backlink = "../";
my $zhtxt = "";
while ($ARGV[0] =~ /^-/) {
    my $opt = shift @ARGV;
    last if $opt eq "--";
    if ($opt =~ /^--jspath=(.+)$/) {
        $jspath = $1;
    } elsif ($opt =~ /^--docbase=(.+)$/) {
        $docbase = $1;
    } elsif ($opt =~ /^--backlink=(.+)$/) {
        $backlink = $1;
    } elsif ($opt =~ /^--zhtxt=(.+)$/) {
        $zhtxt = $1;
    } else {
        die "jspage.pl: unrecognised option '$opt'\n";
    }
}

open my $footerfile, "<", shift @ARGV or die "footer: open: $!\n";
my $footer = "";
$footer .= $_ while <$footerfile>;
close $footerfile;

# Chinese instruction text, split out of the combined file by "@@@ name"
# section headers (see src/html/zh-instructions.txt). Games without a
# section simply keep the English instructions.
my %zhinst;
if ($zhtxt ne "") {
    open my $zhfile, "<", $zhtxt or die "jspage.pl: zhtxt: open: $!\n";
    my $cur;
    while (my $line = <$zhfile>) {
        if ($line =~ /^@@@\s+(\S+)\s*$/) {
            $cur = $1;
            $zhinst{$cur} = "";
        } elsif (defined $cur) {
            $zhinst{$cur} .= $line;
        }
    }
    close $zhfile;
}

for my $arg (@ARGV) {
    $arg =~ /(.*\/)?([^\/]+)\.html$/ or die;
    my $filename = $2;
    open my $gamefile, "<", $arg or die "$arg: open: $!\n";
    my $unfinished = 0;
    my $docname = $filename;
    chomp(my $puzzlename = <$gamefile>);
    while ($puzzlename =~ s/^([^:=]+)(=([^:]+))?://) {
        if ($1 eq "unfinished") {
            $unfinished = 1;
        } elsif ($1 eq "docname") {
            $docname = $3;
        } else {
            die "$arg: unknown keyword '$1'\n";
        }
    }
    my $instructions = "";
    $instructions .= $_ while <$gamefile>;
    close $gamefile;

    # If we have Chinese instructions for this game, emit both language
    # versions; the i18n CSS shows only the active one.
    my $instructionsblock;
    if (exists $zhinst{$filename}) {
        my $zh = $zhinst{$filename};
        $zh =~ s/\s+$//;
        $instructionsblock =
            "<div data-lang=\"en\">${instructions}</div>\n" .
            "<div data-lang=\"zh\">${zh}</div>\n";
    } else {
        $instructionsblock = $instructions;
    }

    open my $outpage, ">", "${filename}.html";

    my $unfinishedtitlefragment = $unfinished ? "an unfinished puzzle " : "";
    my $unfinishedheading = $unfinished
        ? "<h2 align=center><span data-lang=\"en\">an unfinished puzzle</span><span data-lang=\"zh\">一个未完成的谜题</span></h2>\n"
        : "";
    my $pagetitle =
        "${puzzlename}, ${unfinishedtitlefragment}from Simon Tatham's Portable Puzzle Collection";
    my $unfinishedpara;
    my $links;
    if ($unfinished) {
        $unfinishedpara = <<EOF;
<p>
<span data-lang="en">You have found your way to a page containing an <em>unfinished</em> puzzle in my collection, not linked from the <a href="${backlink}">main puzzles page</a>. Don't be surprised if things are hard to understand or don't work as you expect.</span>
<span data-lang="zh">你打开的是一页<em>未完成</em>的谜题：它没有链在<a href="${backlink}">主谜题页</a>上。如果有些地方看不明白或不符合预期，别惊讶。</span>
EOF
        $links = <<EOF;
<p align="center">
<a href="${backlink}"><span data-lang="en">Back to main puzzles page</span><span data-lang="zh">回到主谜题页</span></a>
<span data-lang="en"> (which does not link to this)</span><span data-lang="zh">（那页没有链到这里）</span>
EOF
    } else {
        $unfinishedpara = "";
        $links = <<EOF;
<p align="center">
<a href="${docbase}${docname}.html#${docname}"><span data-lang="en">Full instructions</span><span data-lang="zh">完整说明</span></a>
|
<a href="${backlink}"><span data-lang="en">Back to main puzzles page</span><span data-lang="zh">回到主谜题页</span></a>
EOF
    }

    print $outpage <<EOF;
<!DOCTYPE html>
<html data-lang="en" data-game="${filename}" data-title-en="${pagetitle}">
<head>
<meta http-equiv="Content-Type" content="text/html; charset=UTF-8" />
<title>${pagetitle}</title>
<script src="${jspath}i18n-data.js"></script>
<script src="${jspath}i18n-boot.js"></script>
<script defer type="text/javascript" src="${jspath}${filename}.js"></script>
<style>
/* Language switching: only show the elements of the active language. */
html[data-lang="en"] [data-lang="zh"] { display: none; }
html[data-lang="zh"] [data-lang="en"] { display: none; }
#langtoggle {
    position: fixed;
    top: 6px;
    right: 8px;
    z-index: 10;
    font: inherit;
    font-size: 0.8em;
    padding: 0.15em 0.5em;
}

/* Top-level form for the game menu */
#gamemenu {
    margin-top: 0;
    margin-bottom: 0.375em;
    /* Add a little mild text formatting */
    font-weight: bold;
    font-size: 0.8em;
    text-align: center
}

main {
    text-align: center;
}

/* Inside that form, the main menu bar and every submenu inside it is a <ul> */
#gamemenu ul {
    list-style: none;  /* get rid of the normal unordered-list bullets */
    /* make top-level menu bar items appear side by side */
    display: flex;
    flex-wrap: wrap;
    justify-content: center;
    margin: 0;
    /* Compensate for the negative margins on menu items by adding a
     * little bit of padding so that the borders of the items don't protrude
     * beyond the menu. */
    padding: 0.5px;
}

/* Individual menu items are <li> elements within such a <ul> */
#gamemenu li {
    /* Suppress the text-selection I-beam pointer */
    cursor: default;
    /* Surround each menu item with a border. */
    border: 1px solid rgb(180,180,180);
    /* Arrange that the borders of each item overlap the ones next to it. */
    margin: -0.5px;
    /* Set position:relative, so that if this item has a submenu it can
     * position itself relative to the parent item. */
    position: relative;
}

#gamemenu li[role=separator] {
    width: 1.5em;
    border: 0;
}

/* The interactive contents of menu items are their child elements. */
#gamemenu li > * {
    /* Line height and padding appropriate to top-level menu items */
    padding: 0.2em 0.75em;
    margin: 0;
    display: block;
}

#gamemenu :disabled {
    /* Grey out disabled buttons */
    color: rgba(0,0,0,0.5);
}

#gamemenu li > :hover:not(:disabled),
#gamemenu li > .focus-within {
    /* When the mouse is over a menu item, highlight it */
    background: rgba(0,0,0,0.3);
}

\@media (max-width:18em) {
    /* Suppress some words in top-level menu items when viewport
     * is very small */
    .verbiage {
        display: none;
    }
}

#gamemenu ul ul {
    /* Second-level menus and below are not displayed by default */
    display: none;
    /* When they are displayed, they are positioned immediately below
     * their parent <li>, and with the left edge aligning */
    position: absolute;
    top: 100%;
    left: 0;
    /* Switch to vertical stacking for drop-down submenus */
    flex-direction: column;
    /* We must specify an explicit background colour for submenus, because
     * they must be opaque (don't want other page contents showing through
     * them). */
    background: white;
    /* And make sure they appear in front. */
    z-index: 50;
}

#gamemenu ul ul.left {
    /* A second-level menu with class "left" aligns its right edge with
     * its parent, rather than its left edge */
    left: inherit; right: 0;
}

/* Menu items in second-level menus and below */
#gamemenu li li {
    /* Inhibit wrapping, so the submenu will expand its width as needed. */
    white-space: nowrap;
    /* Override the text-align:center from above */
    text-align: left;
}

#gamemenu ul ul ul {
    /* Third-level submenus are drawn to the side of their parent menu
     * item, not below it */
    top: 0; left: 100%;
}

#gamemenu ul ul ul.left {
    /* A submenu with class "left" goes to the left of its parent,
     * not the right */
    left: inherit; right: 100%;
}

#gamemenu :hover > ul,
#gamemenu .focus-within > ul {
    /* Last but by no means least, the all-important line that makes
     * submenus be displayed! Any <ul> whose parent <li> is being
     * hovered over gets display:flex overriding the display:none
     * from above. */
    display: flex;
}

#gamemenu button {
    /* Menu items that trigger an action.  We put some effort into
     * removing the default button styling. */
    -moz-appearance: none;
    -webkit-appearance: none;
    appearance: none;
    font: inherit;
    color: inherit;
    background: initial;
    border: initial;
    text-align: inherit;
    width: 100%;
}

#gamemenu .tick {
    /* The tick at the start of a menu item, or its unselected equivalent.
     * This is represented by an <input type="radio">, so we put some
     * effort into overriding the default style. */
    -moz-appearance: none;
    -webkit-appearance: none;
    appearance: none;
    margin: initial;
    font: inherit;
}

#gamemenu .tick::before {
    content: "\\2713";
}

#gamemenu .tick:not(:checked) {
    /* Tick for an unselected menu entry. */
    color: transparent;
}

#gamemenu li > div:after {
    /* Downward arrow for submenu headings at the top level. */
    content: url("data:image/svg+xml,%3Csvg%20xmlns='http://www.w3.org/2000/svg'%20width='10'%20height='10'%3E%3Cpolygon%20points='0,5,10,5,5,10'/%3E%3C/svg%3E");
    margin-left: 0.5em;
}

#gamemenu li li > div:after {
    /* Rightward arrow marker for submenus on lower-level menus. */
    content: url("data:image/svg+xml,%3Csvg%20xmlns='http://www.w3.org/2000/svg'%20width='10'%20height='10'%3E%3Cpolygon%20points='0,0,10,5,0,10'/%3E%3C/svg%3E");
    float: right;
}


#statusbar {
    overflow: hidden;
    text-align: left;
    white-space: nowrap;
    text-overflow: ellipsis;
    background: #d8d8d8;
    border-left: 2px solid #c8c8c8;
    border-top: 2px solid #c8c8c8;
    border-right: 2px solid #e8e8e8;
    border-bottom: 2px solid #e8e8e8;
    height: 1.2em;
}

#dlgdimmer {
    width: 100%;
    height: 100%;
    background: #000000;
    position: fixed;
    opacity: 0.3;
    left: 0;
    top: 0;
    z-index: 99;
}

#dlgform {
    width: 66.6667vw;
    opacity: 1;
    background: #ffffff;
    color: #000000;
    position: absolute;
    border: 2px solid black;
    padding: 20px;
    top: 10vh;
    left: 16.6667vw;
    z-index: 100;
}

#dlgform h2 {
    margin-top: 0px;
}

#resizehandle {
    position: absolute;
    z-index: 1;
    bottom: 0;
    right: 0;
    cursor: se-resize;
}

#resizable {
    position: relative;
    margin: 0 auto;
}

#puzzlecanvas {
    display: block;
    width: 100%;
    /* Let the puzzle handle touch drags itself (see emccpre.js), and
     * stop long-presses from selecting things or popping up callouts. */
    touch-action: none;
    -webkit-user-select: none;
    user-select: none;
    -webkit-touch-callout: none;
    /* This sets the font that will be used in the puzzle. */
    font-family: sans-serif;
}

#apology {
    padding: 0 1em 0 1em;
    margin: 1em;
    border: 2px solid red;
}

.apology-title {
    text-align: center;
}

\@media print {
    /* Interactive controls should be hidden when printing. */
    #gamemenu, #resizehandle { display: none; }
}
</style>
</head>
<body>
<h1 align=center>${puzzlename}</h1>
${unfinishedheading}
<h2 align=center><a href="${backlink}">from Simon Tatham's Portable Puzzle Collection</a></h2>

${unfinishedpara}

<hr>
<main id="puzzle" style="display: none">
<form id="gamemenu"><ul>
  <li><div tabindex="0"><span data-lang="en">Game</span><span data-lang="zh">游戏</span><ul>
    <li><button type="button" id="specific"><span data-lang="en">Enter game ID...</span><span data-lang="zh">输入局面 ID…</span></button></li>
    <li><button type="button" id="random"><span data-lang="en">Enter random seed...</span><span data-lang="zh">输入随机种子…</span></button></li>
    <li><button type="button" id="save"><span data-lang="en">Download save file...</span><span data-lang="zh">下载存档文件…</span></button></li>
    <li><button type="button" id="load"><span data-lang="en">Upload save file...</span><span data-lang="zh">上传存档文件…</span></button></li>
    <li><button type="button" id="prefs"><span data-lang="en">Preferences...</span><span data-lang="zh">偏好设置…</span></button></li>
  </ul></div></li>
  <li><div tabindex="0"><span data-lang="en">Type</span><span data-lang="zh">类型</span><ul role="menu" id="gametype"></ul></div></li>
  <li role="separator"></li>
  <li><button type="button" id="new">
    <span data-lang="en">New<span class="verbiage"> game</span></span><span data-lang="zh">新游戏</span>
  </button></li>
  <li><button type="button" id="restart">
    <span data-lang="en">Restart<span class="verbiage"> game</span></span><span data-lang="zh">重开一局</span>
  </button></li>
  <li><button type="button" id="undo">
    <span data-lang="en">Undo<span class="verbiage"> move</span></span><span data-lang="zh">撤销一步</span>
  </button></li>
  <li><button type="button" id="redo">
    <span data-lang="en">Redo<span class="verbiage"> move</span></span><span data-lang="zh">重做一步</span>
  </button></li>
  <li><button type="button" id="solve">
    <span data-lang="en">Solve<span class="verbiage"> game</span></span><span data-lang="zh">求解本局</span>
  </button></li>
</ul></form>
  <div id="resizable">
  <canvas id="puzzlecanvas" tabindex="0"></canvas>
  <div id="statusbar"></div>
  <svg id="resizehandle" aria-label="resize" width='10' height='10'>
    <title><span data-lang="en">Drag to resize the puzzle. Right-click to restore the default size.</span><span data-lang="zh">拖动以调整谜题大小；右键恢复默认大小。</span></title>
    <path d='M8.5,1.5l-7,7m7,-4l-4,4m4,-1l-1,1'
          stroke='currentColor' stroke-linecap='round'></path>
  </svg>
  </div>
  <p>
    <span data-lang="en">Link to this puzzle:</span><span data-lang="zh">链接到此谜题：</span>
    <a id="permalink-desc"><span data-lang="en">by game ID</span><span data-lang="zh">按局面 ID</span></a>
    <a id="permalink-seed"><span data-lang="en">by random seed</span><span data-lang="zh">按随机种子</span></a>
  </p>
</main>
<button type="button" id="langtoggle">中文</button>
<div id="apology">
<p class="apology-title"><span data-lang="en">If you've been reading this message for more than a second or two, then <strong>this WebAssembly puzzle doesn't seem to be working in your web browser</strong>. Sorry!</span><span data-lang="zh">如果这条消息你已经看了一两秒以上，那么说明这个 WebAssembly 谜题在你的浏览器里没能跑起来。抱歉！</span></p>
<p>
<details>
<summary><span data-lang="en">More information</span><span data-lang="zh">更多信息</span></summary>
<p><span data-lang="en">Most modern browsers should support WASM. I've had reports of success from:</span><span data-lang="zh">现代浏览器大多应支持 WASM。以下浏览器有成功报告：</span></p>
<ul>
<li>Firefox 87.0</li>
<li>Chrome 89.0.4389.114</li>
<li>Safari 14.0.3 (16610.4.3.1.7)</li>
<li>Edge 89.0.774.68</li>
<li>Opera 75.0.3969.149</li>
</ul></p>
<p><span data-lang="en">If this puzzle isn't working in one of those browsers (or a later version), check to see whether you have any local configuration that might have turned off WebAssembly completely, or some kind of blocking software that might have prevented the WASM code from being downloaded in the first place.</span><span data-lang="zh">如果谜题在上述浏览器（或更新版本）里也没跑起来，检查一下你的本地配置是否完全关掉了 WebAssembly，或有某种拦截软件阻止 WASM 代码被下载。</span></p>
<p><span data-lang="en">(For example, in Firefox, it's possible to turn off WASM completely by setting <code>javascript.options.wasm</code> to <code>false</code> in the <code>about:config</code> interface. If you've done that, or something analogous in another browser, this puzzle won't run.)</span><span data-lang="zh">（例如在 Firefox 里，可以在 <code>about:config</code> 中把 <code>javascript.options.wasm</code> 设为 <code>false</code>，完全关掉 WASM；如果你这么做了，或在别的浏览器里有类似设置，这个谜题就跑不起来。）</span></p>
<p><span data-lang="en">In other browsers, the problem might be that WebAssembly isn't supported at all (for example, Internet Explorer 11), or that a browser update is needed.</span><span data-lang="zh">在其他浏览器里，问题可能是根本不支持 WebAssembly（比如 Internet Explorer 11），或者需要更新浏览器。</span></p>
<p><span data-lang="en">If you think that your browser <em>should</em> support WebAssembly, but this puzzle still isn't running, then please report the problem, including <strong>as much diagnostic information as you can find</strong>.</span><span data-lang="zh">如果你的浏览器<em>理应</em>支持 WebAssembly 却仍跑不起来，请报告问题，并附上<strong>尽量多的诊断信息</strong>。</span></p>
<p><span data-lang="en">In particular, try opening your browser's Javascript error console and then reloading this page, and tell me if it reports any error messages.</span><span data-lang="zh">特别是：打开浏览器的 JavaScript 错误控制台，再刷新本页，看看有没有报错信息。</span></p>
<p><span data-lang="en">Also, if your browser has a network diagnostic tab, try the same experiment, to make sure it is successfully loading both of the auxiliary files <code>${filename}.js</code> and <code>${filename}.wasm</code>.</span><span data-lang="zh">另外，如果浏览器有网络诊断标签页，做同样的实验，确认它成功加载了 <code>${filename}.js</code> 和 <code>${filename}.wasm</code> 两个文件。</span></p>
</details>
</p>
</div>
<hr>

${instructionsblock}

${links}

${footer}
</body>
</html>
EOF

    close $outpage;
}
