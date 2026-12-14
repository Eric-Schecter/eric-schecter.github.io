+++
title = "基于 Three.js 的 3D 符号与字体"
date = "2024-11-14T03:01:00+08:00"
description = "在 Three.js 中混排工程符号和 3D 文字，并用离线 SVG 转字形补充自定义符号。"
blogCategories = ["work", "geometry"]
blogOrder = 3
+++

### 背景介绍：
3D标注业务场景中，需要支持3D文字显示，同时需要显示UI设计稿的图形元素。

这意味着文字标注不仅包含常规中文（如“长仿宋”工程字体）和数字，还经常需要混排大量自定义工程符号（如直径 `Φ`、粗糙度、形位公差等）。

为了解决 **“普通字体库缺工程符号”** 这个痛点，实现了 **离线 SVG 转字形**。

#### 效果呈现
<!-- 这是一张图片，ocr 内容为： -->
![Three.js 中的三维文字与工程符号演示](demo.gif)

### 技术选型：
在3D字体实现中，主流方案：

1. 通过**字形**生成三角面片进行渲染
2. 基于**有向距离场**将文字图案烘培成纹理进行渲染（MSDF）

使用**字形**的方案，会有顶点数量高的问题，好处是渲染精细，即便是复杂文字或图案也不会有模糊问题。在业务性能允许的情况下，表现效果是最好的。

对于基于**有向距离场**的方案，将文字图案的像素信息烘培成Atlas图集，通过专用的文字shader进行采样。渲染文字只需要一个平面，即两个三角形，在不需要支持厚度的场景性能非常好。

然而**有向距离场**在复杂文字或图案的情况下会因为Atlas分辨率不够而变得模糊，再加上支持中文的情况下Atlas图集会比较大，从效果稳定和资源加载上存在劣势。基于实际场景最终选择字形方案。

注：有一种付费方案，基于**slug算法**，直接把贝塞尔曲线控制点传给 Fragment Shader，逐像素算射线交点。它能同时解决“无限放大绝对锐利”和“中文字库 Atlas 太大”两个问题，成本太高没有考虑。

### 解决思路：
选定字形方案后，本质上我们是通过路径信息，生成三角面片进行3D渲染。

(1) 对于字体文件ttf，借助facetype.js可以获得需要的路径信息。

(2) 对于自定义图案，Threejs有个svgloader可以处理数据，但不能直接使用，需要进一步处理：

1. Y轴反转：SVG的Y轴朝下，而WebGL的Y轴朝上
2. 统一字体大小：UI给予的设计稿中，svg图片不能保证字体大小统一
3. 其他数据：透传fillRule以支持threejs算法正确生成图形
4. 自定义数据：为与文字共同使用一份映射文件，设置自定义unicode

(3) 由于引入中文字体，路径文件一般比较大，会剔除生僻字以减少文件大小。



注：业务中有些图形已经官方支持，只是细节未必跟UI设计稿相符，这种情况也通过svg创建转换

转换字体ttf到json文件：<!-- 这是一个链接，标题为：https://gero3.github.io/facetype.js/ -->
[https://gero3.github.io/facetype.js/](https://gero3.github.io/facetype.js/)

通过绘制内容识别unicode：<!-- 这是一个链接，标题为：https://shapecatcher.com/ -->
[https://shapecatcher.com/](https://shapecatcher.com/)

{{< font-workflow >}}

### 核心算法剖析：
整套流程中，有两个核心算法，都是借助Threejs处理：

1. 字形离散成三角面片的逻辑，通过Threejs的`ShapeBufferGeometry`来处理的。

以下是`ShapeBufferGeometry`源码

在添加字形数据的时候，将其离散成顶点、修正绕序、调用三角剖分并组装成 GPU 缓冲：

```javascript
function addShape( shape ) {

    const indexOffset = vertices.length / 3;
    // 曲线离散化：按 curveSegments 把外轮廓和所有内孔采样成 2D 折线点集
    const points = shape.extractPoints( curveSegments );

    let shapeVertices = points.shape;
    const shapeHoles = points.holes;

    // 绕序修正：统一外轮廓与内孔绕序（保证两者方向相反、法线朝向一致）
    if ( ShapeUtils.isClockWise( shapeVertices ) === false ) {
        shapeVertices = shapeVertices.reverse();
    }

    // 内孔必须顺时针（与外轮廓相反），否则反转
    for ( let i = 0, l = shapeHoles.length; i < l; i ++ ) {
        const shapeHole = shapeHoles[ i ];
        if ( ShapeUtils.isClockWise( shapeHole ) === true ) {
            shapeHoles[ i ] = shapeHole.reverse();
        }
    }

    // 核心：调用 Earcut 对“外轮廓 + 内孔”进行三角剖分，返回三角形顶点索引
    const faces = ShapeUtils.triangulateShape( shapeVertices, shapeHoles );

    // 把内孔顶点追加到外轮廓顶点后面，合并为统一顶点列表
    for ( let i = 0, l = shapeHoles.length; i < l; i ++ ) {
        const shapeHole = shapeHoles[ i ];
        shapeVertices = shapeVertices.concat( shapeHole );
    }

    // 写入 3D position（补 z = 0）、法线 (0, 0, 1) 与 UV
    for ( let i = 0, l = shapeVertices.length; i < l; i ++ ) {
        const vertex = shapeVertices[ i ];
        vertices.push( vertex.x, vertex.y, 0 );
        normals.push( 0, 0, 1 );
        uvs.push( vertex.x, vertex.y );
    }

    // 加上 indexOffset 偏移量，写入全局三角形索引数组
    for ( let i = 0, l = faces.length; i < l; i ++ ) {
        const face = faces[ i ];
        const a = face[ 0 ] + indexOffset;
        const b = face[ 1 ] + indexOffset;
        const c = face[ 2 ] + indexOffset;
        indices.push( a, b, c );
    }
}
```

其中的核心算法是：

（1）通过**鞋带公式**计算2D有向面积，判断顺逆时针

（2）通过**耳切法**进行三角化

```javascript
// 鞋带公式（Shoelace Formula）：计算 2D 多边形有向面积
static area( contour ) {
    const n = contour.length;
    let a = 0.0;
    for ( let p = n - 1, q = 0; q < n; p = q ++ ) {
        a += contour[ p ].x * contour[ q ].y - contour[ q ].x * contour[ p ].y;
    }
    return a * 0.5;
}

// 面积 < 0 判定为顺时针
static isClockWise( pts ) {
    return ShapeUtils.area( pts ) < 0;
}

// 打包成 Earcut 需要的扁平数组格式，执行耳切法三角剖分
static triangulateShape( contour, holes ) {
    const vertices = [];      // 扁平化的 [x0, y0, x1, y1, ...]
    const holeIndices = [];   // 记录每个孔洞在 vertices 中的起始索引
    const faces = [];

    removeDupEndPts( contour );
    addContour( vertices, contour );

    let holeIndex = contour.length;
    holes.forEach( removeDupEndPts );
    for ( let i = 0; i < holes.length; i ++ ) {
        holeIndices.push( holeIndex );
        holeIndex += holes[ i ].length;
        addContour( vertices, holes[ i ] );
    }

    // 底层调用 Mapbox Earcut（孔洞桥接 + 循环切耳）
    const triangles = Earcut.triangulate( vertices, holeIndices );

    for ( let i = 0; i < triangles.length; i += 3 ) {
        faces.push( triangles.slice( i, i + 3 ) );
    }
    return faces;
}
```



2. 判断svg是填充还是孔

svg中只是绘制路径，不会考虑顺逆时针，因此类似`Φ`的三角化会遇到哪些需要填充，哪些是孔的问题。

在 svgloader中，使用的是射线法判断嵌套包含关系，会先用 `isPointInsidePolygon` 统计每条子路径被多少条外层路径包含：当 `fillRule === 'evenodd'` 时，包含层数为偶数的是实体 `Shape`，包含层数为奇数的自动归为 `holes`；

```javascript
// 射线法（Ray Casting）：判断点 p 是否在多边形 polygon 内部
function isPointInsidePolygon( inPt, inPolygon ) {
    const polyLen = inPolygon.length;
    let inside = false;
    for ( let p = polyLen - 1, q = 0; q < polyLen; p = q ++ ) {
        let edgeLowPt = inPolygon[ p ];
        let edgeHighPt = inPolygon[ q ];

        // 检查射线 y = inPt.y 是否跨越当前边 (edgeLowPt, edgeHighPt)
        let edgeDx = edgeHighPt.x - edgeLowPt.x;
        let edgeDy = edgeHighPt.y - edgeLowPt.y;
        if ( Math.abs( edgeDy ) > Number.EPSILON ) {
            if ( edgeDy < 0 ) {
                edgeLowPt = inPolygon[ q ]; edgeDx = - edgeDx;
                edgeHighPt = inPolygon[ p ]; edgeDy = - edgeDy;
            }
            if ( inPt.y < edgeLowPt.y || inPt.y > edgeHighPt.y ) continue;

            if ( inPt.y === edgeLowPt.y ) {
                if ( inPt.x === edgeLowPt.x ) return true;
            } else {
                // 叉积判断点在边的左侧还是右侧（等价于向右发射射线求交）
                const perpEdge = edgeDy * ( inPt.x - edgeLowPt.x ) - edgeDx * ( inPt.y - edgeLowPt.y );
                if ( perpEdge === 0 ) return true;
                if ( perpEdge < 0 ) continue;
                inside = ! inside; // 每穿过一条边翻转一次奇偶状态
            }
        }
    }
    return inside;
}
```

### 总结
本文通过字形处理业务场景中的3D文字和图案的转换，这套方案仅基于几何数据，在无需修改渲染器 Shader 的前提下，实现了中文工程字体与自定义 SVG 符号的高精度 3D 混排，能够稳定满足常规 CAD/MBD 标注场景的锐利度与性能需求。
