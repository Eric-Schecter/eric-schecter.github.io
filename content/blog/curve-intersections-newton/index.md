+++
title = "曲线求交与牛顿迭代法"
date = "2023-04-06T23:12:00+08:00"
description = "从椭圆求交出发，通过二分法、切线逼近与泰勒展开理解牛顿迭代法。"
blogCategories = ["geometry", "work"]
blogOrder = 1
+++

### 故事的起源——为了彼此相遇
当我们需要求解两条曲线的交点时，会转化为联立两个方程求解。

以解基本椭圆方程为例：

```plain
x * x / (a1 * a1) + y * y / (b1 * b1) = 1 椭圆方程1
x * x / (a2 * a2) + y * y / (b2 * b2) = 1 椭圆方程2
设 c = (a2 * a2 - a1 * a1) * (b1 * b1 * b2 * b2)/(a2 * a2 * b1 * b1 - a1 * a1 * b2 * b2)；
若 c < 0, 无解
若 c >= 0, 有解
y = Math.sqrt(((a2 * a2 - a1 * a1) * (b1 * b1 * b2 * b2)) / (a2 * a2 * b1 * b1 - a1 * a1 * b2 * b2));
x = Math.sqrt((a1 * a1 * b1 * b1 - a1 * a1 * y * y)/(b1 * b1));
```

最终我们能够得到x和y的表达式，将已经量代入求解，我们可以得到交点的情况。

![椭圆交点可视化](cover.png)

交点可视化

上面的例子我们通过代入消元法得到十分友好的表达式，但在有些情况代入法可能会使问题变得十分复杂。如两带位移和旋转的椭圆相交问题：

![带位移和旋转的椭圆方程](curve-intersections.gif)

联立两个上述方程代入消元，会面临一元四次方程的求解，很难得到最终的表达式。

### 数值解与解析解——当你不再追求完美
在解方程中，我们会考虑数值解或解析解，相关定义如下：

解析解：通过解方程得到的精确解

数值解：通过不断逼近得到的近似解



以求算术平方根为例

题目：给你一个非负整数 x ，计算并返回 x 的 算术平方根

```javascript
var mySqrt = function(x) {
    let left = 0;
    let right = x;
    let ans = 0;
    while(left<=right){
        const mid = left + Math.floor((right-left)/2);
        if(mid*mid<=x){
            left = mid+1;
            ans = mid;
        }else{
            right = mid-1;
        }
    }
    return ans;
};
```

通过二分法不断地迭代，即使我们没有算术平方根的表达式，也可以得到近似解。

### 更快的结合——有一位媒人叫牛顿
相比于二分法，牛顿迭代法具有更快的迭代速度。

原因是：**牛顿迭代法是基于切线逼近求解**

还是以求算术平方根为例，求sqrt(x)，为了可视化，我们的目标是用交点呈现要求的解，因此改变一下方程：

y=x^2−c

则当y=0时，c的平方根为方程的解。

从图中可知，方程的解等价于曲线与x轴的交点的x坐标值。



当我们取x=x0，则曲线上的点为（x0，x0^2-c）

根据曲线的斜率方程 f′(x0)=2x0 ，得出与该点相切的直线方程：

y = 2x0(x-x0) + x0^2 -c

令y=0，得出

x=0.5 * (x0+C/x0)

在图形上表现为垂直于x轴的直线，以该直线与曲线交点再次求切线，不断重复上述过程，逼近交点值。

以下为两次迭代的示意图，当迭代的差距很小时，我们得出近似解。

[https://www.desmos.com/calculator/vj8gyu0lqi](https://www.desmos.com/calculator/vj8gyu0lqi) —— 可以改变数值体验

![牛顿迭代的切线逼近](newton-tangent.gif)



根据上述思路，我们得出以下求解过程

```javascript
var mySqrt = function(x) {
    if(x === 0){
        return 0;
    }
    let c = x;
    let x0 = x;
    while(true){
        xi = 0.5 * (x0 + c/x0);
        if(x0-xi < 1e-7){ // 当迭代差距小于阈值，得到目标值
            break;
        }
        x0 = xi;
    }
    return x0;
};
```

当不断迭代过程中，前后两次迭代差距小于阈值（1e-7），则说明我们已经逼近目标值，得出结果。

### 泰勒展开式——当你发现媒人的吸引力
上述求解我们通过图形可视化推导牛顿迭代法。

在数学上，牛顿迭代法的理论基础源于泰勒展开式。

泰勒展开式是用于将复杂函数拆解成无数个简单函数求和的方法。

泰勒展开式的定义如下：设f(x)是一个连续可导函数，x0是它的近似零点，则在x0处的泰勒展开式为：

f(x)=f(x0)+f'(x0)(x-x0)+0.5 * f'(x0)(x-x0)^2+...

我们取一阶泰勒展开，得到

f(x)=f(x0)+f'(x0)(x-x0)

等价于上个例子中的

y = 2x0(x-x0) + x0^2 -c

其中，2x0为导数f'(x0)，x0^2 -c 为f(x)在x0的值。

因此，牛顿迭代法在可视化中的表现是不断求切线逼近目标值，在数学上是不断地对方程做一阶泰勒展开趋近目标值的方法。

### 求解一元二次方程——换种角度思考人生
我们从数学的角度入手，尝试求解一元二次方程与x轴的交点：

f(x)=x^2-2x-2

首先对方程在x0处做一阶泰勒展开，根据公式：

f(x)=f(x0)+f'(x0)(x-x0)

得到：

f(x) = x0^2-2x0-2 + (2x0-2)(x-x0)

f(x) = 2(x0-1)x - (x0^2 + 2)

令f(x) = 0，求解x，得到：

x = (x0 ^ 2 + 2)/(2(x0 - 1))

我们同样不断迭代，得到近似解，以下为两次迭代的示意图

[https://www.desmos.com/calculator/ie6wag2ry6](https://www.desmos.com/calculator/ie6wag2ry6)

![一元二次方程的迭代过程](quadratic-newton.gif)



在代码层面上，我们替换了新的迭代公式，同时去掉变量c。

```javascript
var solveEquation = function(x) {
    let x0 = x;
    let xi = x;
    while(true){
        xi = (x0 ** 2 + 2)/(2*(x0 - 1)) // 迭代公式
        if(x0-xi < 1e-7){ // 当迭代差距小于阈值，得到目标值
            break;
        }
        x0 = xi;
    }
    return x0;
};
```

当我们取x0为5时，得到的结果为2.732，非常接近图示的结果。

### 求解二元二次方程组
牛顿迭代法的关键是得到迭代公式，对于二元二次方程组，推导过程如下：

设两方程分别为f(x,y)和g(x,y)，在(x0,y0)处一阶泰勒展开：

f(x,y) = f(x0,y0) + fx(x0,y0)(x-x0) + fy(x0,y0)(y-y0)

g(x,y) = g(x0,y0) + gx(x0,y0)(x-x0) + gy(x0,y0)(y-y0)

其中fx，fy，gx，gy分别为对x，y的偏导数。

令f(x,y) = 0，g(x,y) = 0，我们得出迭代公式：

{{< blog-math display=true >}}x = x0 + \frac{f(x0,y0)gy(x0,y0) - g(x0,y0)fy(x0,y0)}{gx(x0,y0)fy(x0,y0) - fx(x0,y0)gy(x0,y0)}{{< /blog-math >}}

{{< blog-math display=true >}}y = y0 + \frac{g(x0,y0)fx(x0,y0) - f(x0,y0)gx(x0,y0)}{gx(x0,y0)fy(x0,y0) - fx(x0,y0)gy(x0,y0)}{{< /blog-math >}}

当分母 gx(x0,y0)fy(x0,y0) - fx(x0,y0)gy(x0,y0) != 0时成立。



我们以求解两椭圆相交问题为例，设两椭圆为：

x^2/a1^2 + y^2/b1^2 =1

x^2/a2^2 + y^2/b2^2 =1

我们得到

f(x,y) = x^2/a1^2 + y^2/b1^2 - 1

g(x,y) = x^2/a2^2 + y^2/b2^2 - 1

根据上述迭代方程，我们得到：

{{< blog-math display=true >}}x_{1} = x_{0} + \frac{(\frac{x_{0}^2}{a_{1}^2} + \frac{y_{0}^2}{b_{1}^2 } - 1)*\frac{2 *y_{0}}{b_{2}^2} - (\frac{x_{0}^2}{a_{2}^2} + \frac{y_{0}^2}{b_{2}^2} - 1) * \frac{2*y_{0}}{b_{1}^2}}{\frac{2 * x_{0}}{a_{2}^2} * \frac{2 * y_{0}}{b_{1}^2} - \frac{2 * x_{0}}{a_{1}^2} * \frac{2 * y_{0}}{b_{2} ^2}}{{< /blog-math >}}

{{< blog-math display=true >}}y_{1} = y_{0} + \frac{(\frac{x_{0}^2}{a_{2}^2} + \frac{y_{0}^2}{b_{2}^2 } - 1)*\frac{2 *x_{0}}{a_{1}^2} - (\frac{x_{0}^2}{a_{1}^2} + \frac{y_{0}^2}{b_{1}^2} - 1) * \frac{2*x_{0}}{a_{2}^2}}{\frac{2 * x_{0}}{a_{2}^2} * \frac{2 * y_{0}}{b_{1}^2} - \frac{2 * x_{0}}{a_{1}^2} * \frac{2 * y_{0}}{b_{2} ^2}}{{< /blog-math >}}

当{{< blog-math >}}\frac{2 * x_{0}}{a_{2}^2} * \frac{2 * y_{0}}{b_{1}^2} - \frac{2 * x_{0}}{a_{1}^2} * \frac{2 * y_{0}}{b_{2} ^2}{{< /blog-math >}}!= 0 时，等式成立



之后不断迭代，知道前后位置距离小于阈值，得出结果。

### 雅可比矩阵与海森矩阵——多元的泰勒展开
一元函数的泰勒展开：

![一元泰勒展开](taylor-one-variable.svg)

二元函数的泰勒展开：

![二元泰勒展开](taylor-two-variables.svg)

随着变量及阶数的增加，表达式会越来越长，因此可以改写成矩阵形式简化表达式：

以二元函数的泰勒展开为例：

![泰勒展开的矩阵形式](taylor-matrix.svg)

其中一阶偏导数矩阵为雅可比矩阵，二阶偏导数矩阵为海森矩阵。

海森矩阵是方阵，而雅可比矩阵则不一定。

### 矛盾的开始——当人生出现了第二种选择
无论是上述的二分法还是牛顿迭代法，我们都只求出了一个解。

但是实际情况方程组的解可能不止一个。



### 故事的落幕——成年人的世界啥都要
回到最初的问题，我们需要对两个带有位移和椭圆的方程求解，得到他们交点的所有情况。





[https://leetcode.cn/problems/sqrtx/description/](https://leetcode.cn/problems/sqrtx/description/)

[https://wenku.baidu.com/view/cac8012db4daa58da0114ae8.html?_wkts_=1680755886597](https://wenku.baidu.com/view/cac8012db4daa58da0114ae8.html?_wkts_=1680755886597)
