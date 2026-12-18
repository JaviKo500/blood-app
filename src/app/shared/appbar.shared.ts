import { Component, computed, contentChild, Directive, inject, input, model } from "@angular/core";
import { ColorScheme } from "@ng-native/device";
import { nativePlatform } from "@ng-native/fabric";
import { NativeHeader, NativeHeaderItem, NativeSearchBar } from "@ng-native/router";

@Directive({ selector: '[appBarLeft]' })
export class AppBarLeft {}

@Directive({ selector: '[appBarRight]' })
export class AppBarRight {}

/**
 * On Android a left item makes react-native-screens drop the toolbar's title, so there the title
 * is drawn in the left item, after the projected buttons.
 */
@Component({
   selector: 'app-bar',
   imports: [NativeHeader, NativeHeaderItem, NativeSearchBar],
   template: `
      <native-header [title]="title()" [largeTitle]="largeTitle()" [tabBarHidden]="tabBarHidden()">
         @if (searchPlaceholder(); as placeholder) {
            <!-- The system's own search field: under the large title on iOS, in the toolbar on Android.
                 Always in sight, not tucked above the list: it is the fast way to a person. -->
            <native-header-item type="searchBar">
               <native-search-bar
                  [(query)]="query"
                  [placeholder]="placeholder"
                  placement="stacked"
                  [hideWhenScrolling]="false"
                  cancelButtonText="Cancelar"
                  autoCapitalize="none"
                  [tintColor]="searchTint()"
               />
            </native-header-item>
         }
         @if (right()) {
            <native-header-item type="right">
               <ng-content select="[appBarRight]" />
            </native-header-item>
         }
      </native-header>
   `,
})

export class AppBar {
   readonly title = input.required<string>();
   readonly largeTitle = input(true);
   /** Hide the tab bar while this page is in front of its tab, as on a pushed detail page. */
   readonly tabBarHidden = input(false);

   /** Set, the bar has a search field with this placeholder, and `query` is what is typed in it. */
   readonly searchPlaceholder = input<string>();
   readonly query = model('');

   private readonly scheme = inject(ColorScheme);
   protected readonly android = nativePlatform() === 'android';
   /**
    * iOS: the caret and Cancel in the brand's crimson, as the form's caret; brand-light on dark.
    * Android reads tintColor as the field's background, so there it is left to the system.
    */
   protected readonly searchTint = computed(() =>
      this.android ? undefined : this.scheme.current() === 'dark' ? '#ff5c7a' : '#d70032');
   protected readonly left = contentChild(AppBarLeft);
   protected readonly right = contentChild(AppBarRight);
}
